-- The team's own numbers and the owner's monthly commission sheet.
-- Staff see their visits, clients and target (in visits, never in euros: Francisco,
-- 2026-12-01). Money stays with the owner: what each professional earned is worked
-- out in the app from completed bookings, and paying it is recorded here.

-- A monthly goal in visits, set by a manager in Mais > Equipa. Null: no goal.
alter table professionals add column if not exists visit_target smallint
  check (visit_target is null or visit_target between 1 and 2000);

-- "Marcar como pago": one row per professional and month, owner only.
create table if not exists commission_payouts (
  salon_id uuid not null references salons (id) on delete cascade,
  professional_id uuid not null references professionals (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  visits int not null default 0 check (visits >= 0),
  amount_cents int not null check (amount_cents >= 0),
  paid_at timestamptz not null default now(),
  primary key (professional_id, month)
);
create index if not exists commission_payouts_salon_idx on commission_payouts (salon_id, month);
alter table commission_payouts enable row level security;
create policy commission_payouts_owner on commission_payouts for all
  using (is_owner(salon_id)) with check (is_owner(salon_id));

-- The professional must belong to the salon.
create or replace function commission_payout_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform 1 from professionals where id = new.professional_id and salon_id = new.salon_id;
  if not found then raise exception 'profissional_invalido'; end if;
  return new;
end;
$$;
create trigger commission_payouts_check before insert or update on commission_payouts
  for each row execute function commission_payout_check();
create trigger commission_payouts_locked before insert or update or delete on commission_payouts
  for each row execute function refuse_when_locked();
