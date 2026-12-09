-- 0054: end of the free trial, same rules as the maintenance app.
--  * Trial: 30 days with everything on (unchanged).
--  * Day 31 to 60: read-only at once (no 14-day grace for the trial any more): the team sees and
--    exports everything, online bookings are paused, clients can still cancel.
--  * After day 60: paused. The panel opens only the subscription page and the data export.
--  * Paid salons keep the 14 days after the paid period before read-only, then 30 more to pause.
--  * Reminder emails: 7, 3 and 1 days before the trial ends; when it ends; 10 and 20 days into
--    read-only; 3 days and 1 day before the pause.

-- When the account becomes read-only (null: never, for now).
create function salon_lock_at(p_salon uuid) returns timestamptz
language sql stable security definer set search_path = public as $$
  select case
    when s.subscription = 'experimental' then s.trial_ends_at
    when s.subscription = 'cancelada' then coalesce(s.paid_until, s.trial_ends_at)
    when s.subscription = 'ativa' then s.paid_until + interval '14 days'
    when s.subscription = 'em_atraso' then coalesce(s.paid_until, s.trial_ends_at) + interval '14 days'
  end
  from salons s where s.id = p_salon
$$;
grant execute on function salon_lock_at(uuid) to anon, authenticated;

create or replace function salon_locked(p_salon uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(now() > salon_lock_at(p_salon), false)
$$;

create function salon_paused(p_salon uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(now() > salon_lock_at(p_salon) + interval '30 days', false)
$$;
grant execute on function salon_paused(uuid) to anon, authenticated;

-- The new reminder kinds.
alter table reminder_log drop constraint if exists reminder_log_kind_check;
alter table reminder_log add constraint reminder_log_kind_check check (kind in (
  'gratis_7', 'gratis_3', 'gratis_1', 'gratis_0', 'leitura_10', 'leitura_20', 'pausa_3', 'pausa_1', 'atraso_5', 'atraso_10'));

create or replace function reminders_due() returns table (
  salon_id uuid, salon_name text, owner_email text, kind text, invoice_id uuid, detail text
) language sql stable security definer set search_path = public as $$
  with today as (select (now() at time zone 'Europe/Lisbon')::date as d),
  trial as (
    select s.id, s.name, coalesce(b.email, u.email::text) as email, s.trial_ends_at,
           (s.trial_ends_at at time zone 'Europe/Lisbon')::date - (select d from today) as left_days
    from salons s join auth.users u on u.id = s.owner_id left join salon_billing b on b.salon_id = s.id
    where s.subscription = 'experimental'
  ),
  trial_kind as (
    select t.*, case
      when left_days between 4 and 7 then 'gratis_7'
      when left_days between 2 and 3 then 'gratis_3'
      when left_days = 1 then 'gratis_1'
      when left_days between -9 and 0 then 'gratis_0'
      when left_days between -19 and -10 then 'leitura_10'
      when left_days between -26 and -20 then 'leitura_20'
      when left_days between -28 and -27 then 'pausa_3'
      when left_days between -30 and -29 then 'pausa_1' end as kind
    from trial t
  ),
  late as (
    select s.id, s.name, coalesce(b.email, u.email::text) as email, i.id as invoice_id, i.number, i.kind as doc_kind,
           (select d from today) - i.due_on as late_days
    from invoices i join salons s on s.id = i.salon_id join auth.users u on u.id = s.owner_id
    left join salon_billing b on b.salon_id = s.id
    where i.status = 'por_pagar' and i.due_on is not null and s.subscription <> 'cancelada'
  ),
  late_kind as (
    select l.*, case when late_days between 5 and 9 then 'atraso_5' when late_days between 10 and 13 then 'atraso_10' end as kind
    from late l
  )
  select t.id, t.name, t.email, t.kind, null::uuid,
         case when t.left_days > 0 then 'Grátis acaba em ' || t.left_days || ' d'
              when t.left_days > -27 then 'Só leitura há ' || -t.left_days || ' d'
              else 'Pausa em ' || (30 + t.left_days) || ' d' end
  from trial_kind t
  where t.kind is not null and not exists (
    select 1 from reminder_log r where r.salon_id = t.id and r.kind = t.kind and r.status <> 'falhou'
      and r.sent_at > t.trial_ends_at - interval '10 days')
  union all
  select l.id, l.name, l.email, l.kind, l.invoice_id, case when l.doc_kind = 'pedido' then 'Pedido ' else 'Fatura ' end || l.number || ' com ' || l.late_days || ' d de atraso'
  from late_kind l
  where l.kind is not null and not exists (
    select 1 from reminder_log r where r.invoice_id = l.invoice_id and r.kind = l.kind and r.status <> 'falhou')
  order by 2
$$;

-- The email now also says when the account pauses.
drop function claim_reminder(uuid, text, uuid);
create function claim_reminder(p_salon uuid, p_kind text, p_invoice uuid default null) returns table (
  log_id uuid, owner_email text, salon_name text, kind text, trial_ends_at timestamptz, lock_on date,
  invoice_number text, amount_cents int, issued_on date, due_on date, payments jsonb, doc_kind text, price_cents int, pause_on date
) language plpgsql security definer set search_path = public as $$
declare
  v_role text := coalesce(current_setting('role', true), 'none');
  v_auto boolean := v_role = 'service_role';
  v_due record; v_id uuid;
begin
  if not v_auto and not is_platform_admin() then raise exception 'sem_permissao'; end if;
  if v_auto and coalesce((select (value->>'automaticos')::boolean from platform_settings where key = 'lembretes'), false) is not true then
    return;
  end if;
  select * into v_due from reminders_due() d
  where d.salon_id = p_salon and d.kind = p_kind and d.invoice_id is not distinct from p_invoice;
  if not found or v_due.owner_email is null then return; end if;
  insert into reminder_log (salon_id, invoice_id, kind, email, automatic, sent_by)
  values (p_salon, p_invoice, p_kind, v_due.owner_email, v_auto, auth.uid()) returning id into v_id;
  return query
    select v_id, v_due.owner_email, s.name, p_kind, s.trial_ends_at,
           (salon_lock_at(s.id) at time zone 'Europe/Lisbon')::date,
           i.number, i.amount_cents, i.issued_on, i.due_on,
           coalesce((select value from platform_settings where key = 'pagamentos'), '{}'::jsonb),
           i.kind, salon_price_cents(s.id),
           ((salon_lock_at(s.id) + interval '30 days') at time zone 'Europe/Lisbon')::date
    from salons s left join invoices i on i.id = p_invoice
    where s.id = p_salon;
end $$;
revoke execute on function claim_reminder(uuid, text, uuid) from public, anon;
grant execute on function claim_reminder(uuid, text, uuid) to authenticated, service_role;
