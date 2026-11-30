-- 0045: "Emails da experiência" — short tips by email during the 30-day free trial (Worker, every morning).
-- (0044 is kept for the treatment cards.)
--
-- Day 0 welcome and the 5 wins, day 1 bring your clients, day 3 link on Instagram and Google,
-- day 7 the first week in numbers, day 14 the extras (shop, vouchers, Club), day 21 what to do
-- before the trial ends, day 27 the 30 days in numbers and how to continue. Each one at most once
-- per salon (trial_emails), only while the salon is in the trial, never to demo salons, and never
-- to an owner who switched them off (salons.tips_email, link in every email).
-- Day 27 is skipped when the automatic payment reminders are on (they already write on day 27).
-- The admin can switch the whole sequence off in platform_settings 'dicas' {"ligado": false}.

alter table salons add column if not exists tips_email boolean not null default true;

create table trial_emails (
  salon_id uuid not null references salons(id) on delete cascade,
  kind text not null check (kind in ('dia0', 'dia1', 'dia3', 'dia7', 'dia14', 'dia21', 'dia27')),
  email text,
  status text not null default 'a_enviar' check (status in ('a_enviar', 'enviado', 'falhou')),
  sent_at timestamptz not null default now(),
  primary key (salon_id, kind)
);
alter table trial_emails enable row level security;
create policy trial_emails_admin on trial_emails for select using (is_platform_admin());

alter table platform_settings drop constraint platform_settings_key_check;
alter table platform_settings add constraint platform_settings_key_check check (key in ('pagamentos', 'lembretes', 'ia', 'resumo', 'dicas'));
insert into platform_settings (key, value) values ('dicas', '{"ligado": true}') on conflict (key) do nothing;

-- Which email each salon is due today. A day missed (Worker down) is caught the next day only,
-- so nobody gets a pile of old tips at once.
create function trial_emails_due() returns table (salon_id uuid, kind text)
language sql stable security definer set search_path = public as $$
  with s as (
    select s.id, (now() at time zone 'Europe/Lisbon')::date - (s.created_at at time zone 'Europe/Lisbon')::date as age
    from salons s
    where s.subscription = 'experimental' and s.tips_email and not s.is_demo
      and coalesce((select (value->>'ligado')::boolean from platform_settings where key = 'dicas'), true)
  ),
  k(kind, d) as (values ('dia0', 0), ('dia1', 1), ('dia3', 3), ('dia7', 7), ('dia14', 14), ('dia21', 21), ('dia27', 27))
  select s.id, k.kind from s join k on s.age between k.d and k.d + 1
  where not exists (select 1 from trial_emails t where t.salon_id = s.id and t.kind = k.kind)
    and not (k.kind = 'dia27' and coalesce((select (value->>'automaticos')::boolean from platform_settings where key = 'lembretes'), false));
$$;
revoke execute on function trial_emails_due() from public, anon, authenticated;
grant execute on function trial_emails_due() to service_role;

-- Records the email before it goes (so it is never sent twice) and returns what it needs.
-- Numbers are since the salon was created; bookings named "Teste..." don't count.
create function claim_trial_email(p_salon uuid, p_kind text) returns table (
  owner_email text, salon_name text, slug text, kind text, trial_ends_at timestamptz,
  bookings int, online int, clients int, services int, push boolean, price_cents int
) language plpgsql security definer set search_path = public as $$
declare v_email text;
begin
  if coalesce(current_setting('role', true), 'none') <> 'service_role' then raise exception 'sem_permissao'; end if;
  if not exists (select 1 from trial_emails_due() d where d.salon_id = p_salon and d.kind = p_kind) then return; end if;
  select coalesce(b.email, u.email::text) into v_email
    from salons s join auth.users u on u.id = s.owner_id left join salon_billing b on b.salon_id = s.id where s.id = p_salon;
  if v_email is null then return; end if;
  insert into trial_emails (salon_id, kind, email) values (p_salon, p_kind, v_email) on conflict do nothing;
  if not found then return; end if;
  return query
    select v_email, s.name, s.slug, p_kind, s.trial_ends_at,
      (select count(*)::int from bookings x where x.salon_id = s.id and x.client_name not ilike 'teste%' and x.status <> 'cancelada'),
      (select count(*)::int from bookings x where x.salon_id = s.id and x.client_name not ilike 'teste%' and x.status <> 'cancelada' and x.source = 'online'),
      (select count(*)::int from salon_clients c where c.salon_id = s.id),
      (select count(*)::int from services v where v.salon_id = s.id and v.active),
      exists (select 1 from push_subscriptions p where p.salon_id = s.id),
      salon_price_cents(s.id)
    from salons s where s.id = p_salon;
end $$;
revoke execute on function claim_trial_email(uuid, text) from public, anon, authenticated;
grant execute on function claim_trial_email(uuid, text) to service_role;

create function trial_email_result(p_salon uuid, p_kind text, p_ok boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('role', true), 'none') <> 'service_role' then raise exception 'sem_permissao'; end if;
  update trial_emails set status = case when p_ok then 'enviado' else 'falhou' end
  where salon_id = p_salon and kind = p_kind and status = 'a_enviar';
end $$;
revoke execute on function trial_email_result(uuid, text, boolean) from public, anon, authenticated;
grant execute on function trial_email_result(uuid, text, boolean) to service_role;

-- "Não quero receber estas dicas": the Worker checks the link's signature, then calls this.
create function stop_trial_emails(p_salon uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('role', true), 'none') <> 'service_role' then raise exception 'sem_permissao'; end if;
  update salons set tips_email = false where id = p_salon;
end $$;
revoke execute on function stop_trial_emails(uuid) from public, anon, authenticated;
grant execute on function stop_trial_emails(uuid) to service_role;
