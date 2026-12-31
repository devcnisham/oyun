-- Courts: a venue with several courts takes one booking per court in the same hour.
--
-- The old guards allowed one live booking per half of a pitch, and one block per venue, in an hour. They are
-- replaced by one rule each: every booking (and block) covers a range of "places", and two that share a venue,
-- date and hour may not overlap. A court is one place, a half is one place, and a booking with neither covers
-- every place, so it clashes with everything. Nothing that was refused before is accepted now, except two
-- different courts.
-- Holds are not changed: players online still check out the whole venue or a half.
-- Safe to run again. Safe before or after the app that uses it: until it runs, a second court in the same hour
-- is refused with the usual "just booked" message.

create extension if not exists btree_gist;

begin;

alter table public.bookings
  add column if not exists place int8range generated always as (
    case
      when data->>'courtId' is not null then int8range(hashtext(data->>'courtId')::bigint, hashtext(data->>'courtId')::bigint, '[]')
      when data->>'pitch' in ('A', 'B') then int8range(hashtext('half:' || (data->>'pitch'))::bigint, hashtext('half:' || (data->>'pitch'))::bigint, '[]')
      else int8range(null, null)
    end) stored;
alter table public.bookings drop constraint if exists bookings_live_place_excl;
alter table public.bookings add constraint bookings_live_place_excl
  exclude using gist (turf_id with =, slot_date with =, slot_hour with =, place with &&)
  where (status in ('confirmed', 'checked_in'));
drop index if exists public.bookings_live_half_a_uniq;
drop index if exists public.bookings_live_half_b_uniq;

alter table public.blocks
  add column if not exists place int8range generated always as (
    case
      when data->>'courtId' is not null then int8range(hashtext(data->>'courtId')::bigint, hashtext(data->>'courtId')::bigint, '[]')
      else int8range(null, null)
    end) stored;
alter table public.blocks drop constraint if exists blocks_place_excl;
alter table public.blocks add constraint blocks_place_excl
  exclude using gist (turf_id with =, slot_date with =, slot_hour with =, place with &&);
drop index if exists public.blocks_slot_uniq;

commit;
