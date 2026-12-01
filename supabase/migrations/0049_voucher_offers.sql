-- Gift vouchers, round 2 (migration 0042):
-- 1. "Oferta do salão": a voucher the salon gives away (a birthday, an apology, a prize), with its
--    own title. It is active at once and is not counted as a sale.
-- 2. Where an online request came from (?src= on the link: social media post, poster), once.
-- 3. The holder's view shows the title.

-- The automatic name of the check (gift_vouchers_source_check) is replaced by a named one.
do $$
declare c text;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.gift_vouchers'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%source%'
  loop
    execute format('alter table gift_vouchers drop constraint %I', c);
  end loop;
end $$;
alter table gift_vouchers add constraint gift_vouchers_source_check check (source in ('online', 'balcao', 'oferta'));

alter table gift_vouchers add column if not exists title text check (title is null or length(trim(title)) between 1 and 40);
alter table gift_vouchers add column if not exists src text check (src is null or src ~ '^[a-z0-9-]{1,40}$');

-- The client's page calls this right after request_voucher with the link's ?src=: only in the
-- first 10 minutes and only once, so an old code can't be changed later.
create or replace function set_voucher_src(p_voucher uuid, p_src text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_src is null or p_src !~ '^[a-z0-9-]{1,40}$' then return; end if;
  update gift_vouchers set src = p_src
  where id = p_voucher and src is null and source = 'online' and created_at > now() - interval '10 minutes';
end $$;
revoke execute on function set_voucher_src(uuid, text) from public;
grant execute on function set_voucher_src(uuid, text) to anon, authenticated;

drop function if exists voucher_view(uuid, text);
create function voucher_view(p_salon uuid, p_code text) returns table (
  code text, kind text, service_name text, amount_cents int, balance_cents int, to_name text,
  buyer_name text, message text, status text, expires_on date, title text, source text
)
language sql stable security definer set search_path = public as $$
  select g.code, g.kind, g.service_name, g.amount_cents, g.balance_cents, g.to_name,
         split_part(g.buyer_name, ' ', 1), g.message,
         case when g.status = 'ativo' and g.expires_on < (now() at time zone 'Europe/Lisbon')::date then 'expirado' else g.status end,
         g.expires_on, g.title, g.source
  from gift_vouchers g
  where g.salon_id = p_salon and g.code = upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g'))
    and g.status <> 'cancelado';
$$;
revoke execute on function voucher_view(uuid, text) from public;
grant execute on function voucher_view(uuid, text) to anon, authenticated;
