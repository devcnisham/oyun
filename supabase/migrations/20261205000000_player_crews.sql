create table if not exists public.player_crews (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  captain_id text not null
);

create table if not exists public.player_crew_members (
  crew_id uuid not null references public.player_crews on delete cascade,
  account_id text not null,
  display_name text not null check (char_length(display_name) between 1 and 80),
  primary key (crew_id, account_id)
);
create index if not exists player_crew_members_account_idx on public.player_crew_members (account_id);

create table if not exists public.player_crew_invites (
  token_hash text primary key,
  crew_id uuid not null references public.player_crews on delete cascade,
  expires_at timestamptz not null
);

create table if not exists public.player_crew_games (
  id uuid primary key default gen_random_uuid(),
  crew_id uuid not null references public.player_crews on delete cascade,
  sport text not null,
  venue_id text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  booking_id text unique,
  unique (crew_id, id)
);

create table if not exists public.player_crew_rsvps (
  crew_id uuid not null,
  game_id uuid not null,
  account_id text not null,
  response text not null check (response in ('in', 'maybe', 'out')),
  primary key (game_id, account_id),
  foreign key (crew_id, game_id) references public.player_crew_games (crew_id, id) on delete cascade,
  foreign key (crew_id, account_id) references public.player_crew_members on delete cascade
);

alter table public.player_crews enable row level security;
alter table public.player_crew_members enable row level security;
alter table public.player_crew_invites enable row level security;
alter table public.player_crew_games enable row level security;
alter table public.player_crew_rsvps enable row level security;

revoke all on public.player_crews, public.player_crew_members, public.player_crew_invites,
  public.player_crew_games, public.player_crew_rsvps from public, anon, authenticated;
grant select, insert, update, delete on public.player_crews, public.player_crew_members, public.player_crew_invites,
  public.player_crew_games, public.player_crew_rsvps to service_role;

create or replace function public.create_player_crew(p_account text, p_name text, p_display_name text)
returns uuid language plpgsql set search_path = '' as $$
declare new_crew_id uuid;
begin
  insert into public.player_crews (name, captain_id) values (p_name, p_account) returning id into new_crew_id;
  insert into public.player_crew_members (crew_id, account_id, display_name)
    values (new_crew_id, p_account, p_display_name);
  return new_crew_id;
end;
$$;

create or replace function public.redeem_player_crew_invite(p_token_hash text, p_account text, p_display_name text)
returns uuid language plpgsql set search_path = '' as $$
declare invited_crew_id uuid;
begin
  select crew_id into invited_crew_id from public.player_crew_invites
    where token_hash = p_token_hash and expires_at > now() for update;
  if invited_crew_id is null then return null; end if;

  -- Existing members can follow a link without consuming it.
  insert into public.player_crew_members (crew_id, account_id, display_name)
    values (invited_crew_id, p_account, p_display_name)
    on conflict (crew_id, account_id) do nothing;
  if found then
    delete from public.player_crew_invites where token_hash = p_token_hash;
  end if;
  return invited_crew_id;
end;
$$;

revoke all on function public.create_player_crew(text, text, text),
  public.redeem_player_crew_invite(text, text, text) from public, anon, authenticated;
grant execute on function public.create_player_crew(text, text, text),
  public.redeem_player_crew_invite(text, text, text) to service_role;
