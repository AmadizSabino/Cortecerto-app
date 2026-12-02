-- The first week's tip emails (migration 0045) also for salons that pay from the start.
-- A salon marked 'ativa' on its first days (paid on day 1) got no emails at all, because the tips
-- were only for 'experimental'. It now gets the setup tips (days 0, 1, 3 and 7); the ones about the
-- end of the free trial (14, 21, 27) stay for salons on the trial only.
create or replace function trial_emails_due() returns table (salon_id uuid, kind text)
language sql stable security definer set search_path = public as $$
  with s as (
    select s.id, s.subscription, (now() at time zone 'Europe/Lisbon')::date - (s.created_at at time zone 'Europe/Lisbon')::date as age
    from salons s
    where s.subscription in ('experimental', 'ativa') and s.tips_email and not s.is_demo
      and coalesce((select (value->>'ligado')::boolean from platform_settings where key = 'dicas'), true)
  ),
  k(kind, d) as (values ('dia0', 0), ('dia1', 1), ('dia3', 3), ('dia7', 7), ('dia14', 14), ('dia21', 21), ('dia27', 27))
  select s.id, k.kind from s join k on s.age between k.d and k.d + 1
  where not exists (select 1 from trial_emails t where t.salon_id = s.id and t.kind = k.kind)
    and (s.subscription = 'experimental' or k.kind in ('dia0', 'dia1', 'dia3', 'dia7'))
    and not (k.kind = 'dia27' and coalesce((select (value->>'automaticos')::boolean from platform_settings where key = 'lembretes'), false));
$$;
revoke execute on function trial_emails_due() from public, anon, authenticated;
grant execute on function trial_emails_due() to service_role;
