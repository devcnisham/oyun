\set ON_ERROR_STOP 1
begin;
do $$
declare
  v_venue uuid; v_booking uuid; v_payment uuid;
begin
  if public.record_refund('no_such_order', 'r0', 'processed', 1, 'x') then raise exception 'FAIL: unknown order accepted'; end if;

  -- A booking made for the test only; rolled back at the end
  set local session_replication_role = replica;
  v_booking := gen_random_uuid();
  insert into oyun.payments (booking_id, provider_order_id, amount) values (v_booking, 'order_rt', 900) returning id into v_payment;
  insert into oyun.refunds (payment_id, booking_id, amount, reason) values (v_payment, v_booking, 900, 'slot taken');

  if not public.record_refund('order_rt', 'rfnd_rt', 'processed', 900, 'race') then raise exception 'FAIL: refund not recorded'; end if;
  perform public.record_refund('order_rt', 'rfnd_rt', 'processed', 900, 'race');
  if (select count(*) from oyun.refunds where payment_id = v_payment) <> 1 then raise exception 'FAIL: duplicate refund row'; end if;
  if (select status || ':' || provider_refund_id from oyun.refunds where payment_id = v_payment) <> 'processed:rfnd_rt' then raise exception 'FAIL: pending row not completed'; end if;
  raise notice 'record refund tests passed';
end $$;
rollback;
