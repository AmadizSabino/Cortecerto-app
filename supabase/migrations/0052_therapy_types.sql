-- 0052: three more kinds of business, for therapists who know their trade by its own name
-- (Francisco, 2026-12-02: a chiropractor does not look for "Massagem").
--   quiropraxia, osteopatia, fisioterapia   new salon types; they work like massagem (rooms, gaps, packs)
--   salons.areas                            may name them too (and spa, which 0039 left out)
--   admin_set_salon_type()                  the admin changes a salon's type, written to the audit log
--
-- Scheduling only: the app keeps no clinical records (health data, GDPR art. 9). The sector pages and help
-- say so, and that treatment notes belong in the practice's own clinical system.

alter type salon_type add value if not exists 'quiropraxia';
alter type salon_type add value if not exists 'osteopatia';
alter type salon_type add value if not exists 'fisioterapia';

alter table salons drop constraint if exists salons_areas_check;
alter table salons add constraint salons_areas_check check (areas <@ array['barbearia', 'cabeleireiro', 'unhas', 'depilacao', 'estetica',
  'sobrancelhas', 'maquilhagem', 'massagem', 'spa', 'quiropraxia', 'osteopatia', 'fisioterapia']);

-- The admin moves a salon to another type (a chiropractor who signed up as Massagem). The type changes the
-- words and suggestions only; services, prices and bookings stay as they are.
create or replace function admin_set_salon_type(p_salon uuid, p_type text) returns void
language plpgsql security definer set search_path = public as $$
declare v_old text;
begin
  if not is_platform_admin() then raise exception 'sem_permissao'; end if;
  if not exists (select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid where t.typname = 'salon_type' and e.enumlabel = p_type) then
    raise exception 'tipo_invalido';
  end if;
  select type::text into v_old from salons where id = p_salon;
  if v_old is null then raise exception 'salao_nao_existe'; end if;
  if v_old = p_type then return; end if;
  update salons set type = p_type::salon_type, areas = array_remove(areas, p_type) where id = p_salon;
  insert into admin_audit (actor, salon_id, action, details)
    values (auth.uid(), p_salon, 'tipo_negocio', jsonb_build_object('antes', v_old, 'depois', p_type));
end $$;
revoke execute on function admin_set_salon_type(uuid, text) from public, anon;
grant execute on function admin_set_salon_type(uuid, text) to authenticated;
