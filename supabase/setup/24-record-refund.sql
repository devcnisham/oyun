-- OYUN database setup, step 24: record automatic refunds. Run after step 23 in Supabase → SQL Editor.
-- Records the outcome of an automatic refund against the payment of a gateway order. oyun.confirm_payment
-- already leaves a 'pending' row when the slot was lost; this completes it, or adds one if there is none.
-- Returns false when the order has no payment row. Needs slot booking v2 (step 9). Safe to run again.

create or replace function public.record_refund(
  p_provider_order_id text, p_provider_refund_id text, p_status text, p_amount int, p_reason text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  pay oyun.payments;
begin
  select * into pay from oyun.payments where provider_order_id = p_provider_order_id for update;
  if not found then return false; end if;

  update oyun.refunds
     set status = p_status, provider_refund_id = coalesce(p_provider_refund_id, provider_refund_id)
   where payment_id = pay.id and status = 'pending';
  if not found and not exists (select 1 from oyun.refunds where payment_id = pay.id) then
    insert into oyun.refunds (payment_id, booking_id, amount, status, provider_refund_id, reason)
    values (pay.id, pay.booking_id, p_amount, p_status, p_provider_refund_id, p_reason);
  end if;
  return true;
end $$;

revoke all on function public.record_refund(text, text, text, int, text) from public, anon, authenticated;
grant execute on function public.record_refund(text, text, text, int, text) to service_role;
