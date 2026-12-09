-- 0055: the demo salons (is_demo, slugs demo-*) opened from the website always look busy.
-- Every night their sample bookings are rebuilt: the last 4 weeks and the next 2, about 6 in 10
-- slots taken, busier on Fridays and Saturdays, a few no-shows and cancellations. Only inside the
-- salon's opening hours. Made-up names and 900 numbers (not real phones). Nobody is notified:
-- sample bookings are marked demo, and the booking emails are only sent for bookings made on the page.

create function refresh_demo_bookings() returns int
language plpgsql security definer set search_path = public as $$
declare
  s record; v_day date; v_pro record; v_hour int; v_min int; v_svc record; v_i int := 0; v_start timestamptz;
  v_status booking_status; v_svcs uuid[]; v_n int := 0;
  v_names text[] := array['Ana Costa','Joana Ferreira','Rita Santos','Marta Oliveira','Inês Pereira','Sara Rodrigues','Catarina Martins','Beatriz Sousa',
    'Carolina Fernandes','Mariana Gonçalves','Sofia Lopes','Filipa Almeida','João Silva','Miguel Costa','Rui Ferreira','Tiago Santos','André Pereira',
    'Pedro Oliveira','Diogo Martins','Ricardo Sousa','Nuno Fernandes','Hugo Gonçalves','Luísa Marques','Teresa Ribeiro','Helena Pinto','Vasco Teixeira'];
begin
  for s in select id from salons where is_demo and slug like 'demo-%' loop
    delete from bookings where salon_id = s.id and demo;
    select array_agg(id order by price_cents) into v_svcs from services where salon_id = s.id and active and duration_min <= 60;
    continue when v_svcs is null;
    for v_day in select d::date from generate_series(current_date - 28, current_date + 14, interval '1 day') d loop
      continue when not exists (select 1 from opening_hours h where h.salon_id = s.id and h.weekday = extract(dow from v_day));
      for v_pro in select id from professionals where salon_id = s.id and active order by name loop
        foreach v_hour in array array[9, 10, 11, 14, 15, 16, 17] loop
          v_i := v_i + 1;
          continue when (v_i * 7919) % 10 >= (case when extract(isodow from v_day) in (5, 6) then 8 else 6 end)
                                              - (case when v_day > current_date + 7 then 3 else 0 end);
          v_min := case when v_i % 3 = 0 then 30 else 0 end;
          continue when not exists (select 1 from opening_hours h where h.salon_id = s.id and h.weekday = extract(dow from v_day)
                                     and make_time(v_hour, v_min, 0) >= h.opens and make_time(v_hour, v_min, 0) + interval '60 minutes' <= h.closes);
          select id, duration_min, price_cents into v_svc from services where id = v_svcs[1 + (v_i * 31) % array_length(v_svcs, 1)];
          v_start := (v_day + make_time(v_hour, v_min, 0)) at time zone 'Europe/Lisbon';
          v_status := case when v_start > now() then 'confirmada'::booking_status
                           when v_i % 13 = 0 then 'faltou'::booking_status
                           when v_i % 17 = 0 then 'cancelada'::booking_status else 'concluida'::booking_status end;
          insert into bookings (salon_id, service_id, professional_id, starts_at, ends_at, client_name, client_phone, consent_messages, status, price_cents, source, demo)
          values (s.id, v_svc.id, v_pro.id, v_start, v_start + make_interval(mins => v_svc.duration_min),
                  v_names[1 + (v_i * 13) % array_length(v_names, 1)], '900000' || lpad((1 + (v_i * 13) % array_length(v_names, 1))::text, 3, '0'),
                  true, v_status, v_svc.price_cents,
                  case when v_i % 5 < 3 then 'online' when v_i % 5 = 3 then 'telefone' else 'presencial' end, true)
          on conflict do nothing;
          if found then v_n := v_n + 1; end if;
        end loop;
      end loop;
    end loop;
  end loop;
  return v_n;
end $$;
revoke execute on function refresh_demo_bookings() from public, anon, authenticated;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('refresh-demo-bookings', '15 4 * * *', 'select public.refresh_demo_bookings()');
  end if;
end $$;
