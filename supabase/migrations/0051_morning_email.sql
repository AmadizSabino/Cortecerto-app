-- 0051: "O seu dia no <salão>" — a short email to each salon owner every morning (Worker, daily cron).
--
-- Today's agenda (how many, first and last time, free gaps, who has a birthday), the quiet hours of the
-- next 7 days with a promotion ready to create, a date coming up with a campaign idea, and one post idea.
-- Built from the salon's own data by rules (worker/morning.ts + app/src/lib/morningBrief.ts), no AI.
-- On by default for owners; "Não quero receber" in every email and Definições › Email da manhã switch
-- it off (salons.morning_email). Never to demo salons or locked salons. At most one per salon per day.
-- The admin can switch it off for everyone, and caps how many go per day (the free Resend plan sends
-- 100 a day and the trial tips use the same allowance): platform_settings 'manha' {"ligado", "maximo"}.

alter table salons add column if not exists morning_email boolean not null default true;

create table morning_emails (
  salon_id uuid not null references salons(id) on delete cascade,
  day date not null,
  email text,
  status text not null default 'a_enviar' check (status in ('a_enviar', 'enviado', 'falhou', 'sem_nada')),
  sent_at timestamptz not null default now(),
  primary key (salon_id, day)
);
alter table morning_emails enable row level security;
create policy morning_emails_admin on morning_emails for select using (is_platform_admin());

alter table platform_settings drop constraint platform_settings_key_check;
alter table platform_settings add constraint platform_settings_key_check check (key in ('pagamentos', 'lembretes', 'ia', 'resumo', 'dicas', 'manha'));
insert into platform_settings (key, value) values ('manha', '{"ligado": true, "maximo": 80}') on conflict (key) do nothing;

-- The salons due today's email, most active first, within the day's cap minus the tips already sent today.
create function morning_emails_due() returns table (salon_id uuid)
language sql stable security definer set search_path = public as $$
  with cfg as (
    select coalesce((value->>'ligado')::boolean, true) as on_, coalesce((value->>'maximo')::int, 80) as cap
    from (select (select value from platform_settings where key = 'manha') as value) v
  ),
  used as (
    select (select count(*) from trial_emails where sent_at >= date_trunc('day', now()))
         + (select count(*) from morning_emails where sent_at >= date_trunc('day', now()) and status <> 'sem_nada') as n
  )
  select s.id from salons s, cfg
  where cfg.on_ and s.morning_email and not s.is_demo
    and s.subscription in ('experimental', 'ativa') and not salon_locked(s.id)
    and not exists (select 1 from morning_emails m where m.salon_id = s.id and m.day = (now() at time zone s.timezone)::date)
  order by (select count(*) from bookings b where b.salon_id = s.id and b.created_at > now() - interval '30 days') desc, s.created_at
  limit greatest(0, (select cap from cfg) - (select n from used));
$$;
revoke execute on function morning_emails_due() from public, anon, authenticated;
grant execute on function morning_emails_due() to service_role;

-- Everything the email is built from, as JSON, for one salon on its today. Internal (no grants).
-- Names are the salon's own data going to the salon's own owner. Prices only for the day's total.
create function morning_email_data(p_salon uuid, p_email text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_tz text; v_today date; v_from timestamptz; v_to timestamptz; v_out jsonb;
begin
  select timezone into v_tz from salons where id = p_salon;
  if v_tz is null then return null; end if;
  v_today := (now() at time zone v_tz)::date;
  v_from := v_today::timestamp at time zone v_tz;
  v_to := (v_today + 8)::timestamp at time zone v_tz;
  select jsonb_build_object(
    'owner_email', p_email, 'name', s.name, 'slug', s.slug, 'type', s.type::text, 'timezone', v_tz, 'today', v_today,
    'hours', coalesce((select jsonb_agg(jsonb_build_object('weekday', h.weekday, 'opens', h.opens, 'closes', h.closes)) from opening_hours h where h.salon_id = s.id), '[]'),
    'pro_hours', coalesce((select jsonb_agg(jsonb_build_object('professional_id', h.professional_id, 'weekday', h.weekday, 'opens', h.opens, 'closes', h.closes)) from professional_hours h where h.salon_id = s.id), '[]'),
    'pros', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name) order by p.name) from professionals p where p.salon_id = s.id and p.active), '[]'),
    'bookings', coalesce((select jsonb_agg(jsonb_build_object('starts_at', b.starts_at, 'ends_at', b.ends_at, 'client_name', b.client_name,
        'service', v.name, 'professional_id', b.professional_id, 'price_cents', b.price_cents, 'source', b.source) order by b.starts_at)
      from bookings b join services v on v.id = b.service_id
      where b.salon_id = s.id and b.status in ('pendente', 'confirmada', 'concluida') and b.starts_at >= v_from and b.starts_at < v_from + interval '1 day'), '[]'),
    'busy', coalesce((select jsonb_agg(jsonb_build_object('professional_id', x.professional_id, 'starts_at', x.starts_at, 'ends_at', x.ends_at))
      from busy_slots(s.id, v_from, v_to) x), '[]'),
    'birthdays', coalesce((select jsonb_agg(distinct coalesce(c.name, (select b.client_name from bookings b where b.salon_id = s.id
          and right(regexp_replace(b.client_phone, '\D', '', 'g'), 9) = right(n.phone_key, 9) order by b.created_at desc limit 1)))
      from client_notes n left join salon_clients c on c.salon_id = n.salon_id and c.phone_key = n.phone_key
      where n.salon_id = s.id and n.birthday_day = extract(day from v_today) and n.birthday_month = extract(month from v_today)), '[]'),
    'promos', coalesce((select jsonb_agg(jsonb_build_object('title', p.title, 'weekdays', p.weekdays, 'time_from', p.time_from, 'time_to', p.time_to, 'ends_on', p.ends_on))
      from promotions p where p.salon_id = s.id and p.active and p.starts_on <= v_today + 7 and (p.ends_on is null or p.ends_on >= v_today)), '[]')
  ) into v_out from salons s where s.id = p_salon;
  return v_out;
end $$;
revoke execute on function morning_email_data(uuid, text) from public, anon, authenticated;

-- Records today's email before it goes (never twice) and returns what it is built from.
create function claim_morning_email(p_salon uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_email text; v_tz text;
begin
  if coalesce(current_setting('role', true), 'none') <> 'service_role' then raise exception 'sem_permissao'; end if;
  if not exists (select 1 from morning_emails_due() d where d.salon_id = p_salon) then return null; end if;
  select coalesce(b.email, u.email::text), s.timezone into v_email, v_tz
    from salons s join auth.users u on u.id = s.owner_id left join salon_billing b on b.salon_id = s.id where s.id = p_salon;
  if v_email is null then return null; end if;
  insert into morning_emails (salon_id, day, email) values (p_salon, (now() at time zone v_tz)::date, v_email) on conflict do nothing;
  if not found then return null; end if;
  return morning_email_data(p_salon, v_email);
end $$;
revoke execute on function claim_morning_email(uuid) from public, anon, authenticated;
grant execute on function claim_morning_email(uuid) to service_role;

-- /admin › Sistema › "Enviar um exemplo para mim": today's email of one salon (by default the one with the
-- most bookings this week), addressed to the admin's own login email. Records nothing.
create function morning_email_sample(p_salon uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_salon uuid := p_salon; v_email text;
begin
  if not is_platform_admin() then raise exception 'sem_permissao'; end if;
  select email::text into v_email from auth.users where id = auth.uid();
  if v_salon is null then
    select s.id into v_salon from salons s
    order by (select count(*) from bookings b where b.salon_id = s.id and b.status <> 'cancelada'
      and b.starts_at between now() - interval '1 day' and now() + interval '7 days') desc, s.created_at limit 1;
  end if;
  return morning_email_data(v_salon, v_email) || jsonb_build_object('salon_id', v_salon);
end $$;
revoke execute on function morning_email_sample(uuid) from public, anon;
grant execute on function morning_email_sample(uuid) to authenticated;

-- 'sem_nada': the Worker found nothing worth saying today (closed, or nothing booked and no idea), so no email went.
create function morning_email_result(p_salon uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('role', true), 'none') <> 'service_role' then raise exception 'sem_permissao'; end if;
  if p_status not in ('enviado', 'falhou', 'sem_nada') then raise exception 'estado_invalido'; end if;
  update morning_emails set status = p_status
  where salon_id = p_salon and status = 'a_enviar' and day = (select (now() at time zone timezone)::date from salons where id = p_salon);
end $$;
revoke execute on function morning_email_result(uuid, text) from public, anon, authenticated;
grant execute on function morning_email_result(uuid, text) to service_role;

-- "Não quero receber": the Worker checks the link's signature, then calls this.
create function stop_morning_emails(p_salon uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('role', true), 'none') <> 'service_role' then raise exception 'sem_permissao'; end if;
  update salons set morning_email = false where id = p_salon;
end $$;
revoke execute on function stop_morning_emails(uuid) from public, anon, authenticated;
grant execute on function stop_morning_emails(uuid) to service_role;
