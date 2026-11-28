-- 0042: gift vouchers ("Vales-presente", phase 3 of "CorteCerto para cada negócio").
-- A client buys a voucher on the salon's page (an amount or a service) to offer someone; the salon
-- sells them at the counter too. Each voucher has a code, a validity and a balance the salon uses
-- up at visits. No money goes through CorteCerto: the buyer pays the salon, in the salon or by
-- MB WAY to the salon's own number, and the salon confirms it (like the shop, migration 0032).
-- 1. settings   2. vouchers   3. uses   4. buying online   5. the voucher page   6. using one
-- 7. the phone notification   8. privacy

-- 1. ---------------------------------------------------------------------------
create table voucher_settings (
  salon_id uuid primary key references salons(id) on delete cascade,
  active boolean not null default false,           -- shown on the salon's page
  amounts int[] not null default '{2500,5000,7500}' -- the amounts clients can pick, in cents
    check (cardinality(amounts) between 1 and 6 and 0 < all(amounts) and 100000 >= all(amounts)),
  services boolean not null default true,          -- clients can also offer a service
  months int not null default 12 check (months between 1 and 36),
  pay text not null default 'mbway' check (pay in ('salao', 'mbway')),
  note text check (note is null or length(note) <= 300),
  updated_at timestamptz not null default now()
);
alter table voucher_settings enable row level security;
create policy voucher_settings_public_read on voucher_settings for select using (true);
create policy voucher_settings_manager_write on voucher_settings for all using (has_access(salon_id, 'gestor')) with check (has_access(salon_id, 'gestor'));
create trigger voucher_settings_locked before insert or update or delete on voucher_settings
  for each row execute function refuse_when_locked();

-- 2. ---------------------------------------------------------------------------
-- Codes without look-alike letters (no 0/O, 1/I/L), 8 characters: easy to read out at the counter.
create function new_voucher_code() returns text language sql volatile as $$
  select string_agg(substr('23456789ABCDEFGHJKMNPQRSTUVWXYZ', 1 + floor(random() * 31)::int, 1), '')
  from generate_series(1, 8);
$$;

create table gift_vouchers (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  code text not null default new_voucher_code() check (code ~ '^[2-9A-Z]{8}$'),
  -- valor: an amount to spend on anything; servico: one service (its price when bought).
  kind text not null default 'valor' check (kind in ('valor', 'servico')),
  service_id uuid references services(id) on delete set null,
  service_name text check (service_name is null or length(service_name) <= 80),
  amount_cents int not null check (amount_cents between 100 and 100000),
  balance_cents int not null check (balance_cents >= 0),
  buyer_name text not null check (length(trim(buyer_name)) between 1 and 80),
  buyer_phone text not null default '' check (length(buyer_phone) <= 20),
  to_name text check (to_name is null or length(trim(to_name)) between 1 and 80),
  message text check (message is null or length(message) <= 300),
  pay text not null default 'salao' check (pay in ('salao', 'mbway')),
  source text not null default 'online' check (source in ('online', 'balcao')),
  -- pedido: asked online, waiting for the payment; ativo: paid, can be used; usado: nothing left;
  -- cancelado: not going ahead.
  status text not null default 'pedido' check (status in ('pedido', 'ativo', 'usado', 'cancelado')),
  expires_on date not null,
  paid_at timestamptz,
  push_notified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (salon_id, code),
  check (balance_cents <= amount_cents),
  check (kind = 'valor' or service_name is not null),
  check (status not in ('ativo', 'usado') or paid_at is not null)
);
create index gift_vouchers_salon on gift_vouchers (salon_id, created_at desc);
alter table gift_vouchers enable row level security;
-- Like the shop: from Receção up. Only the owner deletes. Clients see their voucher through voucher_view().
create policy gift_vouchers_team_read on gift_vouchers for select using (has_access(salon_id, 'rececao'));
create policy gift_vouchers_team_insert on gift_vouchers for insert with check (has_access(salon_id, 'rececao'));
create policy gift_vouchers_team_update on gift_vouchers for update using (has_access(salon_id, 'rececao')) with check (has_access(salon_id, 'rececao'));
create policy gift_vouchers_owner_delete on gift_vouchers for delete using (is_owner(salon_id));
create trigger gift_vouchers_locked before insert or update or delete on gift_vouchers
  for each row execute function refuse_when_locked();

-- 3. ---------------------------------------------------------------------------
create table voucher_uses (
  id uuid primary key default gen_random_uuid(),
  voucher_id uuid not null references gift_vouchers(id) on delete cascade,
  salon_id uuid not null references salons(id) on delete cascade,
  amount_cents int not null check (amount_cents > 0),
  note text check (note is null or length(note) <= 200),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index voucher_uses_voucher on voucher_uses (voucher_id);
alter table voucher_uses enable row level security;
create policy voucher_uses_team_read on voucher_uses for select using (has_access(salon_id, 'rececao'));
-- Written only by use_voucher(), which also lowers the balance.

-- 4. ---------------------------------------------------------------------------
-- A client asks for a voucher on the salon's page (clients don't sign in). It becomes usable when
-- the salon confirms the payment.
create function request_voucher(p_salon uuid, p_amount int, p_service uuid, p_name text, p_phone text,
  p_to text default null, p_message text default null)
returns table (id uuid, code text, amount_cents int, pay text, expires_on date)
language plpgsql security definer set search_path = public as $$
declare
  st voucher_settings;
  sv services;
  v_key text := phone_key(p_phone);
  v_amount int; v_kind text := 'valor'; v_name text;
  v_row gift_vouchers;
begin
  select * into st from voucher_settings s where s.salon_id = p_salon and s.active;
  if not found then raise exception 'vales_desligados'; end if;
  if length(trim(coalesce(p_name, ''))) = 0 or length(trim(p_name)) > 80 or length(v_key) < 9 or length(trim(p_phone)) > 20 then
    raise exception 'dados_cliente';
  end if;
  if p_service is not null then
    if not st.services then raise exception 'vale_invalido'; end if;
    select * into sv from services s where s.id = p_service and s.salon_id = p_salon and s.active and not coalesce(s.packages_only, false);
    if not found or sv.price_cents < 100 then raise exception 'vale_invalido'; end if;
    v_kind := 'servico'; v_amount := sv.price_cents; v_name := sv.name;
  else
    if p_amount is null or not (p_amount = any(st.amounts)) then raise exception 'vale_invalido'; end if;
    v_amount := p_amount;
  end if;
  if (select count(*) from gift_vouchers g where g.salon_id = p_salon and g.status = 'pedido'
      and g.source = 'online' and phone_key(g.buyer_phone) = v_key) >= 3 then
    raise exception 'pedidos_a_mais';
  end if;
  insert into gift_vouchers (salon_id, kind, service_id, service_name, amount_cents, balance_cents,
    buyer_name, buyer_phone, to_name, message, pay, source, status, expires_on)
  values (p_salon, v_kind, sv.id, v_name, v_amount, v_amount, trim(p_name), trim(p_phone),
    nullif(left(trim(coalesce(p_to, '')), 80), ''), nullif(left(trim(coalesce(p_message, '')), 300), ''),
    st.pay, 'online', 'pedido', ((now() at time zone 'Europe/Lisbon')::date + make_interval(months => st.months))::date)
  returning * into v_row;
  return query select v_row.id, v_row.code, v_row.amount_cents, v_row.pay, v_row.expires_on;
end;
$$;
revoke execute on function request_voucher(uuid, int, uuid, text, text, text, text) from public;
grant execute on function request_voucher(uuid, int, uuid, text, text, text, text) to anon, authenticated;

-- 5. ---------------------------------------------------------------------------
-- The voucher page (/s/<salon>?vale=<code>): what the person holding the code may see. Never the buyer's phone.
create function voucher_view(p_salon uuid, p_code text) returns table (
  code text, kind text, service_name text, amount_cents int, balance_cents int, to_name text,
  buyer_name text, message text, status text, expires_on date
)
language sql stable security definer set search_path = public as $$
  select g.code, g.kind, g.service_name, g.amount_cents, g.balance_cents, g.to_name,
         split_part(g.buyer_name, ' ', 1), g.message,
         case when g.status = 'ativo' and g.expires_on < (now() at time zone 'Europe/Lisbon')::date then 'expirado' else g.status end,
         g.expires_on
  from gift_vouchers g
  where g.salon_id = p_salon and g.code = upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g'))
    and g.status <> 'cancelado';
$$;
revoke execute on function voucher_view(uuid, text) from public;
grant execute on function voucher_view(uuid, text) to anon, authenticated;

-- 6. ---------------------------------------------------------------------------
-- The team uses part or all of a voucher at a visit. Returns the balance left.
create function use_voucher(p_voucher uuid, p_amount int, p_note text default null) returns int
language plpgsql security definer set search_path = public as $$
declare g gift_vouchers;
begin
  select * into g from gift_vouchers where id = p_voucher for update;
  if not found or not has_access(g.salon_id, 'rececao') then raise exception 'sem_permissao'; end if;
  if g.status <> 'ativo' then raise exception 'vale_nao_ativo'; end if;
  if g.expires_on < (now() at time zone 'Europe/Lisbon')::date then raise exception 'vale_expirado'; end if;
  if p_amount is null or p_amount < 1 or p_amount > g.balance_cents then raise exception 'valor_invalido'; end if;
  insert into voucher_uses (voucher_id, salon_id, amount_cents, note) values (g.id, g.salon_id, p_amount, nullif(left(trim(coalesce(p_note, '')), 200), ''));
  update gift_vouchers set balance_cents = balance_cents - p_amount,
    status = case when balance_cents - p_amount = 0 then 'usado' else status end
  where id = g.id;
  return g.balance_cents - p_amount;
end;
$$;
revoke execute on function use_voucher(uuid, int, text) from public, anon;
grant execute on function use_voucher(uuid, int, text) to authenticated;

-- 7. ---------------------------------------------------------------------------
-- The Worker (/api/notify-voucher) announces a new online request once, right after it is made.
create function claim_voucher_push(p_voucher uuid) returns table (
  salon_id uuid, owner_id uuid, buyer_name text, kind text, service_name text, amount_cents int, pay text
)
language sql security definer set search_path = public as $$
  with claimed as (
    update gift_vouchers g set push_notified_at = now()
    where g.id = p_voucher and g.push_notified_at is null and g.source = 'online'
      and g.created_at > now() - interval '10 minutes'
    returning g.*
  )
  select c.salon_id, s.owner_id, c.buyer_name, c.kind, c.service_name, c.amount_cents, c.pay
  from claimed c join salons s on s.id = c.salon_id;
$$;
revoke execute on function claim_voucher_push(uuid) from public, anon, authenticated;
grant execute on function claim_voucher_push(uuid) to service_role;

-- 8. ---------------------------------------------------------------------------
-- Forgetting a client (as 0032): unpaid requests are cancelled; paid vouchers stay (they are money
-- the salon owes the holder), without the buyer's name or phone.
create or replace function forget_client_rows(p_salon uuid, p_key text) returns int
language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  update bookings set status = 'cancelada'
  where salon_id = p_salon and phone_key(client_phone) = p_key
    and status in ('pendente', 'confirmada') and starts_at > now();
  update bookings set client_name = 'Cliente apagado', client_phone = '', consent_messages = false
  where salon_id = p_salon and phone_key(client_phone) = p_key;
  get diagnostics v_count = row_count;
  delete from booking_addresses a using bookings b where a.booking_id = b.id and b.salon_id = p_salon and b.client_phone = '' and b.client_name = 'Cliente apagado';
  delete from client_notes where salon_id = p_salon and phone_key = p_key;
  delete from walkins where salon_id = p_salon and phone_key(client_phone) = p_key;
  delete from salon_clients where salon_id = p_salon and phone_key = p_key;
  update club_members set name = 'Cliente apagado', phone = '', status = 'cancelado', cancelled_at = coalesce(cancelled_at, now())
  where salon_id = p_salon and phone_key = p_key;
  update client_packs set client_name = 'Cliente apagado', client_phone = '', status = 'cancelado' where salon_id = p_salon and phone_key = p_key;
  delete from package_requests where salon_id = p_salon and phone_key(client_phone) = p_key;
  delete from slot_requests where salon_id = p_salon and phone_key(client_phone) = p_key;
  delete from client_times where salon_id = p_salon and phone_key = p_key;
  update product_orders set status = 'cancelado', cancelled_at = now()
  where salon_id = p_salon and phone_key(client_phone) = p_key and status = 'reservado';
  update product_orders set client_name = 'Cliente apagado', client_phone = '', note = null
  where salon_id = p_salon and phone_key(client_phone) = p_key;
  update gift_vouchers set status = 'cancelado'
  where salon_id = p_salon and phone_key(buyer_phone) = p_key and status = 'pedido';
  update gift_vouchers set buyer_name = 'Cliente apagado', buyer_phone = '', message = null
  where salon_id = p_salon and phone_key(buyer_phone) = p_key;
  return v_count;
end;
$$;
