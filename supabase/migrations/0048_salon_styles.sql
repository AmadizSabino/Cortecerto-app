-- The salon's own styles ("Da casa"), next to the style cards of the app (migration 0030).
-- A manager adds a name, up to 3 photos of the salon's own work, what the client reads, the
-- steps for the team, an optional unlisted YouTube video and the service it is booked as.
-- Photos of real people need their agreement (image rights, Código Civil art. 79, and GDPR):
-- the salon confirms it, and the date is kept, before any photo is shown.

create table if not exists salon_styles (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons (id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 60),
  about text not null default '' check (length(about) <= 400),
  suits text not null default '' check (length(suits) <= 200),
  upkeep text not null default '' check (length(upkeep) <= 120),
  minutes smallint check (minutes is null or minutes between 5 and 600),
  tools text not null default '' check (length(tools) <= 300),
  steps text[] not null default '{}' check (coalesce(array_length(steps, 1), 0) <= 15),
  video text check (video is null or video ~ '^[A-Za-z0-9_-]{6,20}$'),
  service_id uuid references services (id) on delete set null,
  photos text[] not null default '{}' check (coalesce(array_length(photos, 1), 0) <= 3),
  photo_consent_at timestamptz,
  active boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now(),
  check (coalesce(array_length(photos, 1), 0) = 0 or photo_consent_at is not null)
);
create index if not exists salon_styles_salon_idx on salon_styles (salon_id, position);

alter table salon_styles enable row level security;
-- The booking page shows the active ones; the team sees all of them; managers change them.
create policy salon_styles_read on salon_styles for select using (active or has_access(salon_id, 'agenda'));
create policy salon_styles_write on salon_styles for all
  using (has_access(salon_id, 'gestor')) with check (has_access(salon_id, 'gestor'));

-- The service must be the salon's own, photos must sit in the salon's folder, and at most 60 styles.
create or replace function salon_style_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.service_id is not null then
    perform 1 from services where id = new.service_id and salon_id = new.salon_id;
    if not found then raise exception 'servico_invalido'; end if;
  end if;
  if exists (select 1 from unnest(new.photos) p where p not like new.salon_id::text || '/%') then
    raise exception 'foto_invalida';
  end if;
  if tg_op = 'INSERT' and (select count(*) from salon_styles where salon_id = new.salon_id) >= 60 then
    raise exception 'estilos_a_mais';
  end if;
  return new;
end;
$$;
create trigger salon_styles_check before insert or update on salon_styles
  for each row execute function salon_style_check();
create trigger salon_styles_locked before insert or update or delete on salon_styles
  for each row execute function refuse_when_locked();
