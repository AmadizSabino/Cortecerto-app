-- 0040: several salons on one account (Francisco, 2026-11-28).
-- The owner can create more than one salon with the same login and switch between them in the
-- panel. Each salon keeps its own link, agenda, team, clients, settings, trial and invoices.
-- Price: the first salon 19,90 € + IVA a month, each extra salon on the same account 9,90 € + IVA.
-- (Same values as app/src/lib/plan.ts: change both together.)

-- ---------------------------------------------------------------------------- creating another salon
-- Same as 0002, without "ja_tem_salao". A cap of 10 salons per account stops mistakes and abuse.
create or replace function create_salon(p jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'sem_sessao'; end if;
  if (select count(*) from salons where owner_id = auth.uid()) >= 10 then raise exception 'limite_saloes'; end if;

  insert into salons (owner_id, slug, name, type, whatsapp, mbway_number, deposit_cents, theme)
  values (auth.uid(), p->>'slug', p->>'name', (p->>'type')::salon_type,
          nullif(p->>'whatsapp', ''), nullif(p->>'mbway_number', ''),
          coalesce((p->>'deposit_cents')::int, 0), coalesce(p->>'theme', 'classico'))
  returning id into v_id;

  insert into services (salon_id, name, duration_min, price_cents)
  select v_id, s->>'name', (s->>'duration_min')::int, (s->>'price_cents')::int
  from jsonb_array_elements(p->'services') s;

  insert into professionals (salon_id, name)
  select v_id, x #>> '{}' from jsonb_array_elements(p->'professionals') x;

  insert into opening_hours (salon_id, weekday, opens, closes)
  select v_id, (h->>'weekday')::smallint, (h->>'opens')::time, (h->>'closes')::time
  from jsonb_array_elements(p->'hours') h;

  return v_id;
exception when unique_violation then
  raise exception 'slug_ocupado';
end;
$$;

-- ---------------------------------------------------------------------------- which salon
-- Every salon the person owns (oldest first) or works in.
create function my_salons() returns table (salon_id uuid, role text, professional_id uuid, name text, slug text)
language sql stable security definer set search_path = public as $$
  select x.salon_id, x.role, x.professional_id, s.name, s.slug
  from (
    select id as salon_id, 'dono'::text as role, null::uuid as professional_id, 0 as o from salons where owner_id = auth.uid()
    union all
    select m.salon_id, m.access, m.professional_id, 1 from salon_members m where m.user_id = auth.uid()
  ) x join salons s on s.id = x.salon_id
  order by x.o, s.created_at, s.id;
$$;
revoke execute on function my_salons() from public, anon;
grant execute on function my_salons() to authenticated;

-- my_salon() now takes the salon chosen in the panel. Without it (or one the person has no access
-- to) it answers for their first salon, as before.
drop function my_salon();
create function my_salon(p_salon uuid default null) returns table (salon_id uuid, role text, professional_id uuid)
language sql stable security definer set search_path = public as $$
  select x.salon_id, x.role, x.professional_id
  from (
    select id as salon_id, 'dono'::text as role, null::uuid as professional_id, 0 as o from salons where owner_id = auth.uid()
    union all
    select m.salon_id, m.access, m.professional_id, 1 from salon_members m where m.user_id = auth.uid()
  ) x join salons s on s.id = x.salon_id
  order by (x.salon_id = p_salon) desc nulls last, x.o, s.created_at, s.id
  limit 1;
$$;
revoke execute on function my_salon(uuid) from public, anon;
grant execute on function my_salon(uuid) to authenticated;

-- ---------------------------------------------------------------------------- notifications
-- One phone can get the notifications of several salons: one row per salon and device.
alter table push_subscriptions drop constraint push_subscriptions_endpoint_key;
alter table push_subscriptions add constraint push_subscriptions_endpoint_salon unique (endpoint, salon_id);

drop function save_push_subscription(text, text, text);
create function save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_salon uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare s uuid;
begin
  select salon_id into s from my_salon(p_salon);
  if s is null then raise exception 'sem_salao'; end if;
  if not push_endpoint_ok(p_endpoint) then raise exception 'endereco_invalido'; end if;
  insert into push_subscriptions (salon_id, user_id, endpoint, p256dh, auth)
  values (s, auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint, salon_id) do update set user_id = excluded.user_id,
    p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
end $$;
revoke execute on function save_push_subscription(text, text, text, uuid) from public, anon;
grant execute on function save_push_subscription(text, text, text, uuid) to authenticated;

-- ---------------------------------------------------------------------------- price
-- 9,90 € for a salon whose owner has an older salon that is not cancelled; 19,90 € otherwise.
create function salon_price_cents(p_salon uuid) returns int
language sql stable security definer set search_path = public as $$
  select case when exists (
    select 1 from salons o
    where o.owner_id = s.owner_id and o.id <> s.id and o.subscription <> 'cancelada'
      and (o.created_at, o.id) < (s.created_at, s.id)
  ) then 990 else 1990 end
  from salons s where s.id = p_salon;
$$;
revoke execute on function salon_price_cents(uuid) from public, anon;
grant execute on function salon_price_cents(uuid) to authenticated, service_role;

-- For /admin: every salon's monthly price (before IVA) and whether it is an extra salon.
create function admin_salon_prices() returns table (salon_id uuid, price_cents int, extra boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_platform_admin() then raise exception 'sem_permissao'; end if;
  return query select s.id, salon_price_cents(s.id), salon_price_cents(s.id) < 1990 from salons s;
end $$;
revoke execute on function admin_salon_prices() from public, anon;
grant execute on function admin_salon_prices() to authenticated;

-- Payment reminder emails say the salon's own price (as 0026, plus price_cents).
drop function claim_reminder(uuid, text, uuid);
create function claim_reminder(p_salon uuid, p_kind text, p_invoice uuid default null) returns table (
  log_id uuid, owner_email text, salon_name text, kind text, trial_ends_at timestamptz, lock_on date,
  invoice_number text, amount_cents int, issued_on date, due_on date, payments jsonb, doc_kind text, price_cents int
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
           ((case when s.subscription = 'experimental' then s.trial_ends_at else coalesce(s.paid_until, s.trial_ends_at) end + interval '14 days') at time zone 'Europe/Lisbon')::date,
           i.number, i.amount_cents, i.issued_on, i.due_on,
           coalesce((select value from platform_settings where key = 'pagamentos'), '{}'::jsonb),
           i.kind, salon_price_cents(s.id)
    from salons s left join invoices i on i.id = p_invoice
    where s.id = p_salon;
end $$;
revoke execute on function claim_reminder(uuid, text, uuid) from public, anon;
grant execute on function claim_reminder(uuid, text, uuid) to authenticated, service_role;
