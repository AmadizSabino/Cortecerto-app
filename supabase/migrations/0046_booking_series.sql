-- Repeat bookings: a client (or the salon) books the same service with the same
-- professional every few weeks, in one go. Each visit is an ordinary booking with
-- its own manage link; series_id ties them together (the first booking's id).

alter table bookings add column if not exists series_id uuid;
create index if not exists bookings_series_idx on bookings (series_id) where series_id is not null;

-- How many more visits a client may book at once from the booking page. 0: clients can't repeat.
alter table salons add column if not exists repeat_max smallint not null default 6
  check (repeat_max between 0 and 12);

-- Creates the later visits of a series from an existing booking.
-- The booking id is the client's secret (as for the manage link, migration 0007), so the
-- client and service come from that booking, never from the caller.
-- Each date is checked like any online booking (create_booking); a date that fails is
-- reported and skipped, the others are still booked. Only the first visit keeps a deposit.
create or replace function create_booking_series(p_booking uuid, p_starts timestamptz[])
returns table (starts_at timestamptz, booking_id uuid, error text)
language plpgsql security definer set search_path = public as $$
declare
  b bookings;
  v_staff boolean;
  v_max int;
  v_have int;
  v_start timestamptz;
  v_id uuid;
begin
  select * into b from bookings where id = p_booking;
  if not found then raise exception 'marcacao_inexistente'; end if;
  v_staff := auth.uid() is not null and has_access(b.salon_id, 'agenda');
  if b.location = 'domicilio' or b.package_id is not null then raise exception 'repetir_nao_disponivel'; end if;
  if not v_staff and b.status not in ('pendente', 'confirmada') then raise exception 'marcacao_fechada'; end if;
  if b.status in ('cancelada', 'faltou') then raise exception 'marcacao_fechada'; end if;

  select case when v_staff then 12 else repeat_max end into v_max from salons where id = b.salon_id;
  if coalesce(v_max, 0) = 0 then raise exception 'repetir_desligado'; end if;
  select count(*) into v_have from bookings x
    where x.series_id = coalesce(b.series_id, b.id) and x.id <> coalesce(b.series_id, b.id)
      and x.status in ('pendente', 'confirmada');
  if coalesce(array_length(p_starts, 1), 0) = 0 then raise exception 'sem_datas'; end if;
  if v_have + array_length(p_starts, 1) > v_max then raise exception 'repeticoes_a_mais'; end if;

  foreach v_start in array p_starts loop
    starts_at := v_start; booking_id := null; error := null;
    if v_start < b.starts_at + interval '6 days' then
      error := 'intervalo_curto';
    elsif v_start > now() + interval '13 months' then
      error := 'horario_longe';
    else
      begin
        v_id := create_booking(b.salon_id, b.service_id, b.professional_id, v_start,
                               b.client_name, b.client_phone, b.consent_messages);
        update bookings set series_id = coalesce(b.series_id, b.id), deposit = 'nenhum',
               status = case when v_staff then 'confirmada'::booking_status else status end,
               style = b.style
          where id = v_id;
        booking_id := v_id;
      exception when others then
        error := coalesce(substring(sqlerrm from '^[a-z_]+$'), 'erro');
      end;
    end if;
    return next;
  end loop;
  if exists (select 1 from bookings x where x.series_id = coalesce(b.series_id, b.id) and x.id <> b.id) then
    update bookings set series_id = coalesce(series_id, id) where id = b.id;
  end if;
end;
$$;
grant execute on function create_booking_series(uuid, timestamptz[]) to anon, authenticated;

-- The visits of the series a booking belongs to, for the client's manage page.
create or replace function series_for_client(p_booking uuid)
returns table (id uuid, starts_at timestamptz, status booking_status)
language sql stable security definer set search_path = public as $$
  select x.id, x.starts_at, x.status
  from bookings b join bookings x on x.series_id = b.series_id
  where b.id = p_booking and b.series_id is not null
  order by x.starts_at;
$$;
grant execute on function series_for_client(uuid) to anon, authenticated;

-- Cancels this visit and the later ones of its series that may still be changed
-- (within the salon's cancel window). Returns how many were cancelled.
create or replace function cancel_series_by_client(p_booking uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  b bookings;
  v_id uuid;
  v_count int := 0;
begin
  select * into b from bookings where id = p_booking;
  if not found then raise exception 'marcacao_inexistente'; end if;
  if b.series_id is null then
    perform cancel_booking_by_client(p_booking);
    return 1;
  end if;
  for v_id in select x.id from bookings x
      where x.series_id = b.series_id and x.starts_at >= b.starts_at and x.status in ('pendente', 'confirmada')
      order by x.starts_at loop
    begin
      perform cancel_booking_by_client(v_id);
      v_count := v_count + 1;
    exception when others then null; -- too close to change: stays booked
    end;
  end loop;
  if v_count = 0 then raise exception 'fora_do_prazo'; end if;
  return v_count;
end;
$$;
grant execute on function cancel_series_by_client(uuid) to anon, authenticated;
