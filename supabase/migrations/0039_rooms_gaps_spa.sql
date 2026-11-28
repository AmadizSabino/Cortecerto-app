-- 0039: the app for every kind of business (phase 2 of "CorteCerto para cada negócio").
--   spa                       a new salon type
--   services.gap_min          minutes kept free after each booking of that service (changing a massage table, cleaning a cabin)
--   resources                 rooms, cabins and equipment ("Cabine 1", "Máquina de laser")
--   service_resources         what a service needs: any one of the listed resources must be free
--   bookings.gap_min / resource_id  copied and chosen automatically when a booking is made or moved (trigger), on every path
--   busy_resources()          when each resource is taken, for the booking page
--   salons.place_word         what the salon calls its place of work (cadeira, cabine, sala, mesa, marquesa)

alter type salon_type add value if not exists 'spa';

alter table salons add column if not exists place_word text check (place_word in ('cadeira', 'cabine', 'sala', 'mesa', 'marquesa', 'lugar'));
alter table services add column if not exists gap_min int not null default 0 check (gap_min between 0 and 120);
alter table bookings add column if not exists gap_min int not null default 0 check (gap_min between 0 and 120);

create table if not exists resources (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 40),
  kind text not null default 'sala' check (kind in ('sala', 'cabine', 'equipamento', 'cadeira', 'mesa', 'marquesa')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists resources_salon on resources (salon_id);
alter table bookings add column if not exists resource_id uuid references resources(id) on delete set null;
create index if not exists bookings_resource_time on bookings (resource_id, starts_at) where resource_id is not null;

create table if not exists service_resources (
  service_id uuid not null references services(id) on delete cascade,
  resource_id uuid not null references resources(id) on delete cascade,
  primary key (service_id, resource_id)
);

alter table resources enable row level security;
alter table service_resources enable row level security;
-- The booking page needs to know which services need which room (names and ids only, nothing personal).
drop policy if exists resources_read on resources;
create policy resources_read on resources for select using (true);
drop policy if exists resources_write on resources;
create policy resources_write on resources for all using (has_access(salon_id, 'gestor')) with check (has_access(salon_id, 'gestor'));
drop policy if exists service_resources_read on service_resources;
create policy service_resources_read on service_resources for select using (true);
drop policy if exists service_resources_write on service_resources;
create policy service_resources_write on service_resources for all
  using (exists (select 1 from services s where s.id = service_id and has_access(s.salon_id, 'gestor')))
  with check (exists (select 1 from services s join resources r on r.salon_id = s.salon_id
                      where s.id = service_id and r.id = resource_id and has_access(s.salon_id, 'gestor')));
drop trigger if exists resources_locked on resources;
create trigger resources_locked before insert or update or delete on resources for each row execute function refuse_when_locked();

-- Is a resource free between two times (its bookings' gaps included)?
create or replace function resource_free(p_resource uuid, p_from timestamptz, p_to timestamptz, p_except uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (
    select 1 from bookings b
    where b.resource_id = p_resource and b.id is distinct from p_except
      and b.status in ('pendente', 'confirmada', 'concluida')
      and b.starts_at < p_to and b.ends_at + make_interval(mins => b.gap_min) > p_from
  );
$$;

-- Every booking, however it is made (online, by the salon, a package, a moved time): it keeps the
-- service's gap, and when the service needs a room or a machine, one that is free is chosen.
-- None free: 'sala_ocupada'.
create or replace function booking_resources() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_res uuid; v_needs boolean;
begin
  if tg_op = 'INSERT' or new.service_id is distinct from old.service_id then
    select coalesce(s.gap_min, 0) into new.gap_min from services s where s.id = new.service_id;
    new.gap_min := coalesce(new.gap_min, 0);
  end if;
  if new.status not in ('pendente', 'confirmada', 'concluida') then return new; end if;
  select exists (select 1 from service_resources sr join resources r on r.id = sr.resource_id and r.active where sr.service_id = new.service_id)
    into v_needs;
  if not v_needs then new.resource_id := null; return new; end if;
  -- Keep the one it had if it still fits; otherwise the first free one.
  if new.resource_id is not null
     and exists (select 1 from service_resources sr where sr.service_id = new.service_id and sr.resource_id = new.resource_id)
     and resource_free(new.resource_id, new.starts_at, new.ends_at + make_interval(mins => new.gap_min), new.id) then
    return new;
  end if;
  select r.id into v_res from service_resources sr join resources r on r.id = sr.resource_id and r.active
  where sr.service_id = new.service_id and resource_free(r.id, new.starts_at, new.ends_at + make_interval(mins => new.gap_min), new.id)
  order by r.name limit 1;
  if v_res is null then raise exception 'sala_ocupada'; end if;
  new.resource_id := v_res;
  return new;
end $$;
drop trigger if exists bookings_resources on bookings;
create trigger bookings_resources before insert or update of service_id, starts_at, ends_at, status, resource_id on bookings
  for each row execute function booking_resources();

-- When each resource is taken (gaps included), for the booking page to offer only times with a free room.
create or replace function busy_resources(p_salon uuid, p_from timestamptz, p_to timestamptz)
returns table (resource_id uuid, starts_at timestamptz, ends_at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.resource_id, b.starts_at, b.ends_at + make_interval(mins => b.gap_min)
  from bookings b
  where b.salon_id = p_salon and b.resource_id is not null
    and b.status in ('pendente', 'confirmada', 'concluida')
    and b.starts_at < p_to and b.ends_at + make_interval(mins => b.gap_min) > p_from;
$$;
grant execute on function busy_resources(uuid, timestamptz, timestamptz) to anon, authenticated;

-- The professional's time after a booking includes its gap (as in 0031, plus gap_min).
create or replace function slot_taken(p_professional uuid, p_from timestamptz, p_to timestamptz, p_except uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from bookings b
    where b.professional_id = p_professional and b.id is distinct from p_except
      and b.status in ('pendente', 'confirmada', 'concluida')
      and (
        (b.starts_at - make_interval(mins => b.travel_min) < p_to and b.ends_at + make_interval(mins => b.travel_min + b.gap_min) > p_from)
        or (b.proposed_starts_at is not null
            and b.proposed_starts_at < p_to
            and b.proposed_starts_at + (b.ends_at - b.starts_at) > p_from)
      )
  ) or exists (
    select 1 from slot_requests r
    where r.status = 'proposta' and r.proposed_professional_id = p_professional and r.id is distinct from p_except
      and r.proposed_starts_at < p_to and r.proposed_starts_at + make_interval(mins => r.duration_min) > p_from
  ) or is_time_off(p_professional, p_from, p_to);
$$;

create or replace function busy_slots(p_salon uuid, p_from timestamptz, p_to timestamptz)
returns table (professional_id uuid, starts_at timestamptz, ends_at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.professional_id, b.starts_at - make_interval(mins => b.travel_min), b.ends_at + make_interval(mins => b.travel_min + b.gap_min)
  from bookings b
  where b.salon_id = p_salon
    and b.status in ('pendente', 'confirmada', 'concluida')
    and b.starts_at - make_interval(mins => b.travel_min) < p_to and b.ends_at + make_interval(mins => b.travel_min + b.gap_min) > p_from
  union all
  select b.professional_id, b.proposed_starts_at, b.proposed_starts_at + (b.ends_at - b.starts_at)
  from bookings b
  where b.salon_id = p_salon and b.proposed_starts_at is not null
    and b.status in ('pendente', 'confirmada')
    and b.proposed_starts_at < p_to and b.proposed_starts_at + (b.ends_at - b.starts_at) > p_from
  union all
  select r.proposed_professional_id, r.proposed_starts_at, r.proposed_starts_at + make_interval(mins => r.duration_min)
  from slot_requests r
  where r.salon_id = p_salon and r.status = 'proposta'
    and r.proposed_starts_at < p_to and r.proposed_starts_at + make_interval(mins => r.duration_min) > p_from
  union all
  select p.id, t.starts_at, t.ends_at
  from time_off t
  join professionals p on p.salon_id = t.salon_id and (t.professional_id is null or t.professional_id = p.id)
  where t.salon_id = p_salon and t.starts_at < p_to and t.ends_at > p_from;
$$;

-- Online bookings: the new booking's own gap must be free too (as in 0031, plus v_gap).
create or replace function create_booking(
  p_salon uuid, p_service uuid, p_professional uuid, p_starts_at timestamptz,
  p_client_name text, p_client_phone text, p_consent boolean
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_duration int;
  v_base int;
  v_gap int;
  v_price int;
  v_deposit int;
  v_member boolean;
  v_id uuid;
begin
  perform 1 from services where id = p_service and salon_id = p_salon and active;
  if not found then raise exception 'servico_invalido'; end if;
  perform 1 from professionals where id = p_professional and salon_id = p_salon and active;
  if not found then raise exception 'profissional_invalido'; end if;
  select e.price_cents, e.duration_min into v_price, v_base from effective_service(p_service, p_professional) e;
  if v_base is null then raise exception 'servico_invalido'; end if;
  select gap_min into v_gap from services where id = p_service;
  v_duration := coalesce(client_duration(p_salon, p_service, p_professional, p_client_phone), v_base);
  if p_starts_at < now() then raise exception 'horario_passado'; end if;
  if length(trim(p_client_name)) = 0 or length(trim(p_client_phone)) < 9 then
    raise exception 'dados_cliente';
  end if;
  if slot_taken(p_professional, p_starts_at, p_starts_at + make_interval(mins => v_duration + v_gap), null) then
    if v_duration > v_base and not slot_taken(p_professional, p_starts_at, p_starts_at + make_interval(mins => v_base + v_gap), null) then
      raise exception 'horario_curto';
    end if;
    raise exception 'horario_ocupado';
  end if;
  select deposit_cents into v_deposit from salons where id = p_salon;
  select exists (
    select 1 from club_members m join salon_club c on c.salon_id = m.salon_id
    where m.salon_id = p_salon and m.phone_key = phone_key(p_client_phone) and m.status = 'ativo'
      and c.active and c.no_deposit and (m.paid_until is null or m.paid_until >= current_date)
  ) into v_member;

  insert into bookings (salon_id, service_id, professional_id, starts_at, ends_at,
                        client_name, client_phone, consent_messages, deposit, price_cents)
  values (p_salon, p_service, p_professional, p_starts_at,
          p_starts_at + make_interval(mins => v_duration),
          trim(p_client_name), trim(p_client_phone), coalesce(p_consent, false),
          case when v_deposit > 0 and not v_member then 'pendente'::deposit_status else 'nenhum' end, v_price)
  returning id into v_id;
  return v_id;
exception when exclusion_violation then
  raise exception 'horario_ocupado';
end;
$$;
