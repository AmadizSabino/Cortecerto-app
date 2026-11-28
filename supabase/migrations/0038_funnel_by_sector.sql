-- 0038: the funnel per kind of business (the site's pages /barbearias, /unhas, /spa, ..., app/src/lib/industries.ts).
--   site_events.sector  the kind of business the visitor chose on the site (still anonymous: no cookie, nothing personal)
--   'setor'             a new event: a sector card was picked on the home page, detail = the sector
-- and admin_funnel(p_days, p_sector): the same funnel, for one sector or all, plus a table of every sector.

alter table site_events add column if not exists sector text check (sector ~ '^[a-z0-9_-]{1,40}$');
create index if not exists site_events_sector_at on site_events (sector, at) where sector is not null;

alter table site_events drop constraint if exists site_events_name_check;
alter table site_events add constraint site_events_name_check check (name in (
  'visita', 'conta_criada', 'salao_criado', 'marcacao_inicio', 'marcacao_feita', 'whatsapp', 'instalar',
  'cta', 'calculadora', 'registo_aberto', 'passo', 'setor'));

drop function if exists admin_funnel(int);
create or replace function admin_funnel(p_days int default 30, p_sector text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_from timestamptz := now() - make_interval(days => least(greatest(p_days, 1), 90)); v jsonb;
begin
  if not is_platform_admin() then raise exception 'sem_permissao'; end if;
  with e as (select * from site_events where at >= v_from and (p_sector is null or sector = p_sector)),
  u as (select name, detail, count(distinct (visitor, (at at time zone 'Europe/Lisbon')::date)) as n from e group by name, detail),
  -- One row per sector: unique daily visitors at each stage.
  s as (
    select sector, jsonb_build_object(
      'visita', count(distinct (visitor, (at at time zone 'Europe/Lisbon')::date)) filter (where name = 'visita' and page = 'site'),
      'escolheu', count(distinct (visitor, (at at time zone 'Europe/Lisbon')::date)) filter (where name = 'setor'),
      'cta', count(distinct (visitor, (at at time zone 'Europe/Lisbon')::date)) filter (where name = 'cta'),
      'conta_criada', count(distinct (visitor, (at at time zone 'Europe/Lisbon')::date)) filter (where name = 'conta_criada'),
      'no_ar', count(distinct (visitor, (at at time zone 'Europe/Lisbon')::date)) filter (where name = 'passo' and detail = 'no_ar')) as x
    from site_events where at >= v_from and sector is not null group by sector)
  select jsonb_build_object(
    'days', least(greatest(p_days, 1), 90),
    'sector', p_sector,
    'stages', jsonb_build_array(
      jsonb_build_object('id', 'visita', 'n', (select count(distinct (visitor, (at at time zone 'Europe/Lisbon')::date)) from e where name = 'visita' and page = 'site')),
      jsonb_build_object('id', 'cta', 'n', coalesce((select sum(n) from u where name = 'cta'), 0)),
      jsonb_build_object('id', 'registo_aberto', 'n', coalesce((select sum(n) from u where name = 'registo_aberto'), 0)),
      jsonb_build_object('id', 'conta_criada', 'n', coalesce((select sum(n) from u where name = 'conta_criada'), 0)),
      jsonb_build_object('id', 'salao_criado', 'n', coalesce((select sum(n) from u where name = 'salao_criado'), 0)),
      jsonb_build_object('id', 'no_ar', 'n', coalesce((select sum(n) from u where name = 'passo' and detail = 'no_ar'), 0))),
    'cta', (select coalesce(jsonb_object_agg(coalesce(detail, 'outro'), n), '{}') from u where name = 'cta'),
    'steps', (select coalesce(jsonb_object_agg(detail, n), '{}') from u where name = 'passo' and detail is not null),
    'calculator', coalesce((select sum(n) from u where name = 'calculadora'), 0),
    'sectors', (select coalesce(jsonb_object_agg(sector, x), '{}') from s)
  ) into v;
  return v;
end $$;
revoke execute on function admin_funnel(int, text) from public, anon;
grant execute on function admin_funnel(int, text) to authenticated;
