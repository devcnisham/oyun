-- People who ask to hear when booking opens (mobile number or email, from the landing page).
-- Same shape as the other store tables; store_tables() lists it so load_state() and apply_changes() pick it up.
-- Server only: row level security is on and no policy is added, so only the secret key can read or write it.

create or replace function public.store_tables() returns text[]
language sql immutable set search_path = public as $$
  select array[
    'turfs', 'partners', 'staff', 'players', 'bookings', 'blocks', 'offers',
    'add_ons', 'applications', 'wallet_txns', 'holds', 'promo_codes', 'pricing', 'app_config',
    'waitlist', 'payouts', 'open_matches', 'tournaments', 'activity', 'interest_signups'
  ]
$$;

create table if not exists public.interest_signups (
  id text primary key,
  seq bigint generated always as identity,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  rev bigint not null default 0
);
create index if not exists interest_signups_seq_idx on public.interest_signups (seq);
create index if not exists interest_signups_rev_idx on public.interest_signups (rev);
alter table public.interest_signups enable row level security;
