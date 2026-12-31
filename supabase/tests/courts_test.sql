-- Tests for supabase/migrations/20261231000000_courts.sql: which bookings and blocks may share an hour.
\set ON_ERROR_STOP on

create or replace function pg_temp.book(id text, place jsonb, status text default 'confirmed', hr int default 18) returns void language sql as $$
  insert into public.bookings (id, data) values (id, jsonb_build_object(
    'turfId', 'courts_t', 'date', '2026-12-31', 'hour', hr, 'status', status, 'code', 'SA-' || id,
    'amountPaid', 0, 'pricing', '{"total":500,"walletDeduction":0}'::jsonb) || place);
$$;
create or replace function pg_temp.block(id text, place jsonb) returns void language sql as $$
  insert into public.blocks (id, data) values (id, '{"turfId":"courts_t","date":"2026-12-31","hour":18}'::jsonb || place);
$$;
create or replace function pg_temp.refused(label text, stmt text) returns void language plpgsql as $$
begin
  execute stmt;
  raise exception 'FAIL: % was accepted', label;
exception when exclusion_violation then
  raise notice 'ok: % refused', label;
end $$;

begin;
select pg_temp.book('c1', '{"courtId":"court_1"}');
select pg_temp.book('c2', '{"courtId":"court_2"}');
select pg_temp.refused('the same court twice', $$select pg_temp.book('c1b', '{"courtId":"court_1"}')$$);
select pg_temp.refused('the whole venue over a booked court', $$select pg_temp.book('w', '{}')$$);
select pg_temp.book('gone', '{"courtId":"court_1"}', 'cancelled');
select pg_temp.book('later', '{"courtId":"court_1"}', 'confirmed', 19);

select pg_temp.book('whole', '{}', 'confirmed', 20);
select pg_temp.refused('a court under a whole-venue booking', $$select pg_temp.book('c3', '{"courtId":"court_1"}', 'confirmed', 20)$$);
select pg_temp.refused('the whole venue twice', $$select pg_temp.book('whole2', '{}', 'confirmed', 20)$$);

select pg_temp.book('ha', '{"pitch":"A"}', 'confirmed', 21);
select pg_temp.book('hb', '{"pitch":"B"}', 'confirmed', 21);
select pg_temp.refused('the same half twice', $$select pg_temp.book('ha2', '{"pitch":"A"}', 'confirmed', 21)$$);
select pg_temp.refused('the full pitch over a half', $$select pg_temp.book('hf', '{"pitch":"full"}', 'confirmed', 21)$$);

select pg_temp.block('b1', '{"courtId":"court_1"}');
select pg_temp.block('b2', '{"courtId":"court_2"}');
select pg_temp.refused('the same court blocked twice', $$select pg_temp.block('b1b', '{"courtId":"court_1"}')$$);
select pg_temp.refused('the whole venue blocked over a court', $$select pg_temp.block('bw', '{}')$$);
rollback;
select 'courts: all checks passed';
