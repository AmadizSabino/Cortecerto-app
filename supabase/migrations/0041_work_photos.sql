-- 0041: real before and after photos of the work (Francisco, 2026-11-28).
-- Until now "Antes e depois" in the panel was only an AI simulation. Now the professional can also take the
-- real photo before starting and the real one at the end. They are kept privately on the client's card
-- (private bucket "work-photos", one folder per salon, Receção and up), and a manager can show a pair on the
-- salon page, only after ticking that the client agreed. Shown pairs are copied to the public "salon-media"
-- gallery as one gallery item with two photos (salon_photos.before_path), labelled "Foto real".

create table work_photos (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  booking_id uuid references bookings(id) on delete set null,
  phone_key text check (phone_key is null or phone_key ~ '^[0-9]{6,15}$'),
  client_name text check (client_name is null or length(client_name) <= 120),
  style text check (style is null or length(style) <= 300),
  before_path text,
  after_path text,
  -- The gallery item on the salon page, when shown there.
  shared_photo uuid references salon_photos(id) on delete set null,
  -- When the salon recorded that the client agreed to show the photos on the salon page.
  consent_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  check (before_path is not null or after_path is not null)
);
create index work_photos_booking on work_photos (booking_id);
create index work_photos_client on work_photos (salon_id, phone_key, created_at desc);
alter table work_photos enable row level security;
create policy work_photos_team on work_photos for all
  using (has_access(salon_id, 'rececao')) with check (has_access(salon_id, 'rececao'));

-- The client's key comes from the booking, so the photos follow the client's card.
create function work_photos_fill() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_phone text; v_name text;
begin
  if new.booking_id is not null and (new.phone_key is null or new.client_name is null) then
    select client_phone, client_name into v_phone, v_name from bookings where id = new.booking_id and salon_id = new.salon_id;
    if not found then raise exception 'marcacao_invalida'; end if;
    if new.phone_key is null and length(regexp_replace(coalesce(v_phone, ''), '\D', '', 'g')) >= 6 then new.phone_key := phone_key(v_phone); end if;
    new.client_name := coalesce(new.client_name, v_name);
  end if;
  return new;
end;
$$;
create trigger work_photos_fill before insert on work_photos for each row execute function work_photos_fill();
create trigger work_photos_locked before insert or update or delete on work_photos for each row execute function refuse_when_locked();

-- A gallery item can be a pair: path is the "depois", before_path the "antes".
alter table salon_photos add column before_path text;

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('work-photos', 'work-photos', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do nothing;
    execute $p$create policy work_photos_read on storage.objects for select
      using (bucket_id = 'work-photos' and public.has_access(((storage.foldername(name))[1])::uuid, 'rececao'))$p$;
    execute $p$create policy work_photos_write on storage.objects for insert
      with check (bucket_id = 'work-photos' and public.has_access(((storage.foldername(name))[1])::uuid, 'rececao'))$p$;
    execute $p$create policy work_photos_delete on storage.objects for delete
      using (bucket_id = 'work-photos' and public.has_access(((storage.foldername(name))[1])::uuid, 'rececao'))$p$;
  end if;
end $$;

-- Right to be forgotten: the photos go too. Done with a trigger on the booking being anonymised (which
-- forget_client_rows always does), so later versions of forget_client_rows don't need to know about photos.
create function work_photos_forget() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_key text := phone_key(old.client_phone);
begin
  if new.client_phone = '' and old.client_phone <> '' and new.client_name = 'Cliente apagado' and v_key ~ '^[0-9]{6,15}$' then
    delete from salon_photos where id in (select shared_photo from work_photos where salon_id = new.salon_id and phone_key = v_key);
    delete from work_photos where salon_id = new.salon_id and phone_key = v_key;
  end if;
  return new;
end;
$$;
create trigger work_photos_forget after update of client_phone on bookings
  for each row execute function work_photos_forget();
