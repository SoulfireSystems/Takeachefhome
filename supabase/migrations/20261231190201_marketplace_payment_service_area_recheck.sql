-- Match payment reconciliation to the same service-area restriction used for checkout reservation and allocation.
CREATE OR REPLACE FUNCTION public.record_marketplace_payment(p_purchase uuid, p_order text, p_payment text, p_state text, p_reason text)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE r public.chef_connection_requests%ROWTYPE; p public.chef_connection_purchases%ROWTYPE; target text; rid uuid;
BEGIN
 SELECT request_id INTO rid FROM public.chef_connection_purchases WHERE id=p_purchase;
 IF NOT FOUND THEN RETURN 'missing'; END IF;
 SELECT * INTO r FROM public.chef_connection_requests WHERE id=rid FOR UPDATE;
 SELECT * INTO p FROM public.chef_connection_purchases WHERE id=p_purchase FOR UPDATE;
 IF p.square_merchant_id IS NULL OR p.square_order_id IS DISTINCT FROM p_order OR (p.square_payment_id IS NOT NULL AND p.square_payment_id<>p_payment) THEN RETURN 'mismatch'; END IF;
 IF p_state NOT IN ('paid','review','refunded') OR p_payment IS NULL THEN RETURN 'mismatch'; END IF;
 IF p.status='refunded' OR (p.status='review' AND p_state<>'refunded') THEN RETURN p.status; END IF;
 target:=p_state;
 IF p_state='paid' AND p.status='pending' AND (r.status<>'open' OR NOT EXISTS (
  SELECT 1 FROM public.provider_profiles pp WHERE pp.status='active' AND NOT coalesce(pp.owner_paused,false)
    AND pp.account_id IS NOT NULL AND pp.account_id<>r.customer_id
    AND public.provider_serves_market(pp.city,pp.state,pp.service_areas,r.service_city,r.service_state)
    AND (r.category=ANY(pp.services) OR (r.category='private-chef' AND pp.professional_type='chef'))
    AND NOT EXISTS (SELECT 1 FROM public.talent_profiles t WHERE t.account_id=pp.account_id AND t.application_status='REMOVED')
    AND NOT EXISTS (SELECT 1 FROM public.chef_connection_members m WHERE m.request_id=r.id AND m.provider_id=pp.id)
 )) THEN target:='review'; p_reason:='No eligible professional remains; support review required.'; END IF;
 UPDATE public.chef_connection_purchases SET status=target,square_payment_id=p_payment,verified_at=coalesce(verified_at,now()),review_reason=p_reason WHERE id=p_purchase;
 RETURN target;
END $function$
;
