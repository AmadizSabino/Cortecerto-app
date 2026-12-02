-- Partners: people who are not salons (a chiropractor, an accountant, a supplier) with a personal
-- code. A salon that signs up with it is linked to the partner, and the partner earns a share of
-- what that salon pays: by default 20% of the first 12 months, set per partner. CorteCerto pays
-- the partner by hand, against a receipt (recibo verde). Nothing about money is automatic.
-- Link: cortecerto.pt/?ref=<code>. The same field at sign-up also takes a salon's invite (0034).

create table partners (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  code text not null unique check (code ~ '^[a-z0-9-]{3,30}$'),
  email text check (email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (phone is null or phone ~ '^[0-9]{9,15}$'),
  nif text check (nif is null or nif ~ '^[0-9]{9}$'),
  iban text check (iban is null or iban ~ '^[A-Z]{2}[0-9A-Z]{13,32}$'),
  percent numeric(5,2) not null default 20 check (percent > 0 and percent <= 100),
  months int not null default 12 check (months between 1 and 120),
  active boolean not null default true,
  note text check (note is null or length(note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table partners enable row level security;
create policy partners_admin on partners for all using (is_platform_admin()) with check (is_platform_admin());

-- A salon comes from one partner at most. The share and the months are copied from the partner
-- when the salon joins, so changing a partner later never changes what was already agreed.
create table partner_referrals (
  salon_id uuid primary key references salons(id) on delete cascade,
  partner_id uuid not null references partners(id) on delete restrict,
  percent numeric(5,2) not null check (percent > 0 and percent <= 100),
  months int not null check (months between 1 and 120),
  source text not null default 'codigo' check (source in ('codigo', 'admin')),
  created_at timestamptz not null default now()
);
create index partner_referrals_partner on partner_referrals (partner_id);
alter table partner_referrals enable row level security;
create policy partner_referrals_admin on partner_referrals for select using (is_platform_admin());

-- What CorteCerto paid each partner, with the number of their receipt.
create table partner_payouts (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references partners(id) on delete restrict,
  amount_cents integer not null check (amount_cents > 0),
  paid_on date not null default current_date,
  method text not null default 'transferencia' check (method in ('transferencia', 'mbway', 'numerario', 'outro')),
  receipt text check (receipt is null or length(receipt) <= 60),
  note text check (note is null or length(note) <= 500),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index partner_payouts_partner on partner_payouts (partner_id, paid_on desc);
alter table partner_payouts enable row level security;
create policy partner_payouts_admin on partner_payouts for all using (is_platform_admin()) with check (is_platform_admin());

-- Deleting a salon also deletes its invoices and links, and their audit lines pointed at a salon
-- that was no longer there, so the delete failed. Those lines now keep the id in the details.
create function admin_audit_gone_salon() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.salon_id is not null and not exists (select 1 from salons where id = new.salon_id) then
    new.details := new.details || jsonb_build_object('salao_apagado', new.salon_id);
    new.salon_id := null;
  end if;
  return new;
end $$;
create trigger admin_audit_gone_salon before insert on admin_audit for each row execute function admin_audit_gone_salon();

-- Every change goes to the admin's audit log (0025).
create function audit_partner() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_salon uuid; v_action text; v_details jsonb;
begin
  if tg_table_name = 'partners' then
    v_action := case tg_op when 'INSERT' then 'parceiro_criado' when 'DELETE' then 'parceiro_apagado' else 'parceiro_alterado' end;
    v_details := jsonb_strip_nulls(jsonb_build_object('nome', coalesce(new.name, old.name), 'codigo', coalesce(new.code, old.code),
      'percentagem', case when tg_op <> 'DELETE' then new.percent end, 'meses', case when tg_op <> 'DELETE' then new.months end,
      'ativo', case when tg_op <> 'DELETE' then new.active end));
  elsif tg_table_name = 'partner_referrals' then
    v_salon := coalesce(new.salon_id, old.salon_id);
    v_action := case tg_op when 'DELETE' then 'parceiro_salao_removido' else 'parceiro_salao' end;
    v_details := jsonb_build_object('parceiro', (select name from partners where id = coalesce(new.partner_id, old.partner_id)),
      'percentagem', coalesce(new.percent, old.percent), 'meses', coalesce(new.months, old.months), 'origem', coalesce(new.source, old.source));
  else
    v_action := case tg_op when 'DELETE' then 'parceiro_pagamento_apagado' else 'parceiro_pagamento' end;
    v_details := jsonb_strip_nulls(jsonb_build_object('parceiro', (select name from partners where id = coalesce(new.partner_id, old.partner_id)),
      'valor_cents', coalesce(new.amount_cents, old.amount_cents), 'pago_em', coalesce(new.paid_on, old.paid_on), 'recibo', coalesce(new.receipt, old.receipt)));
  end if;
  insert into admin_audit (actor, salon_id, action, details) values (auth.uid(), v_salon, v_action, v_details);
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create function partners_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger partners_touch before update on partners for each row execute function partners_touch();
create trigger partners_audit after insert or update or delete on partners for each row execute function audit_partner();
create trigger partner_referrals_audit after insert or update or delete on partner_referrals for each row execute function audit_partner();
create trigger partner_payouts_audit after insert or update or delete on partner_payouts for each row execute function audit_partner();

-- Sign-up page: whose code is this? Only the partner's name, only for an active partner.
create function partner_code_name(p_code text) returns text
language sql stable security definer set search_path = public as $$
  select name from partners where code = lower(trim(coalesce(p_code, ''))) and active;
$$;
revoke execute on function partner_code_name(text) from public;
grant execute on function partner_code_name(text) to anon, authenticated;

-- Right after sign-up, the new salon's owner records the code they came with: a partner's code,
-- or else a salon's invite (set_referrer, 0034). Only in the first 2 days, and only once.
-- Returns {"tipo": "parceiro" | "salao", "nome": ...}.
create function use_invite_code(p_salon uuid, p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me salons;
  p partners;
  v_code text := lower(trim(coalesce(p_code, '')));
begin
  select * into me from salons where id = p_salon;
  if not found or me.owner_id is distinct from auth.uid() then raise exception 'sem_permissao'; end if;
  if exists (select 1 from partner_referrals where salon_id = p_salon) then
    return (select jsonb_build_object('tipo', 'parceiro', 'nome', x.name) from partner_referrals r join partners x on x.id = r.partner_id where r.salon_id = p_salon);
  end if;
  if exists (select 1 from salon_referrals where referred_salon = p_salon) then
    return jsonb_build_object('tipo', 'salao', 'nome', set_referrer(p_salon, v_code));
  end if;
  if me.created_at < now() - interval '2 days' then raise exception 'convite_tarde'; end if;
  select * into p from partners where code = v_code and active;
  if found then
    insert into partner_referrals (salon_id, partner_id, percent, months) values (me.id, p.id, p.percent, p.months);
    return jsonb_build_object('tipo', 'parceiro', 'nome', p.name);
  end if;
  return jsonb_build_object('tipo', 'salao', 'nome', set_referrer(p_salon, v_code));
end $$;
revoke execute on function use_invite_code(uuid, text) from public, anon;
grant execute on function use_invite_code(uuid, text) to authenticated;

-- The admin links a salon to a partner by hand (it forgot the code), or removes the link (null).
create function admin_link_partner(p_salon uuid, p_partner uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p partners;
begin
  if not is_platform_admin() then raise exception 'sem_permissao'; end if;
  if p_partner is null then delete from partner_referrals where salon_id = p_salon; return; end if;
  select * into p from partners where id = p_partner;
  if not found then raise exception 'parceiro_invalido'; end if;
  if exists (select 1 from salon_referrals where referred_salon = p_salon) then raise exception 'ja_convidado'; end if;
  insert into partner_referrals (salon_id, partner_id, percent, months, source) values (p_salon, p.id, p.percent, p.months, 'admin')
    on conflict (salon_id) do update set partner_id = excluded.partner_id, percent = excluded.percent, months = excluded.months, source = 'admin';
end $$;
revoke execute on function admin_link_partner(uuid, uuid) from public, anon;
grant execute on function admin_link_partner(uuid, uuid) to authenticated;

-- Each salon a partner brought, and what the partner earned on it. Money counted: invoices and
-- payment requests marked paid (an invoice for a request already paid is not counted twice),
-- without VAT (23%), paid in the months that count, from the salon's first payment on.
create function admin_partner_salons() returns table (
  partner_id uuid, salon_id uuid, salon_name text, subscription text, paid_until timestamptz,
  joined_at timestamptz, source text, percent numeric, months int,
  first_paid_on date, counts_until date, paid_net_cents bigint, commission_cents bigint
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_platform_admin() then raise exception 'sem_permissao'; end if;
  return query
    with paid as (
      select i.salon_id, i.paid_on, round(i.amount_cents / 1.23)::bigint as net
      from invoices i where i.status = 'paga' and i.request_id is null and i.paid_on is not null
    ),
    firsts as (select p.salon_id, min(p.paid_on) as first_on from paid p group by p.salon_id),
    rows as (
      select r.partner_id, r.salon_id, s.name, s.subscription::text as sub, s.paid_until, r.created_at, r.source, r.percent, r.months,
        f.first_on, (f.first_on + make_interval(months => r.months))::date as until_on
      from partner_referrals r join salons s on s.id = r.salon_id left join firsts f on f.salon_id = r.salon_id
    )
    select x.partner_id, x.salon_id, x.name, x.sub, x.paid_until, x.created_at, x.source, x.percent, x.months,
      x.first_on, x.until_on,
      coalesce(sum(p.net), 0)::bigint,
      coalesce(sum(round(p.net * x.percent / 100)), 0)::bigint
    from rows x left join paid p on p.salon_id = x.salon_id and p.paid_on >= x.first_on and p.paid_on < x.until_on
    group by x.partner_id, x.salon_id, x.name, x.sub, x.paid_until, x.created_at, x.source, x.percent, x.months, x.first_on, x.until_on
    order by x.created_at desc;
end $$;
revoke execute on function admin_partner_salons() from public, anon;
grant execute on function admin_partner_salons() to authenticated;

-- One line per partner: salons brought, how many pay, earned, paid out and still owed.
create function admin_partners() returns table (
  id uuid, name text, code text, email text, phone text, nif text, iban text, percent numeric, months int,
  active boolean, note text, created_at timestamptz,
  salons int, paying int, earned_cents bigint, paid_out_cents bigint, owed_cents bigint, last_payout_on date
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_platform_admin() then raise exception 'sem_permissao'; end if;
  return query
    with s as (
      select x.partner_id, count(*)::int as n,
        count(*) filter (where x.subscription = 'ativa' and x.paid_until > now())::int as paying,
        sum(x.commission_cents)::bigint as earned
      from admin_partner_salons() x group by x.partner_id
    ),
    o as (select partner_id, sum(amount_cents)::bigint as out, max(paid_on) as last_on from partner_payouts group by partner_id)
    select p.id, p.name, p.code, p.email, p.phone, p.nif, p.iban, p.percent, p.months, p.active, p.note, p.created_at,
      coalesce(s.n, 0), coalesce(s.paying, 0), coalesce(s.earned, 0), coalesce(o.out, 0),
      coalesce(s.earned, 0) - coalesce(o.out, 0), o.last_on
    from partners p left join s on s.partner_id = p.id left join o on o.partner_id = p.id
    order by p.active desc, coalesce(s.earned, 0) - coalesce(o.out, 0) desc, p.name;
end $$;
revoke execute on function admin_partners() from public, anon;
grant execute on function admin_partners() to authenticated;
