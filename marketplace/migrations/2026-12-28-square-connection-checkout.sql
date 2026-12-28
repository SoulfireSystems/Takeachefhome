-- Store Square checkout identity on the existing purchase ledger. No new user or payment records.
ALTER TABLE public.chef_connection_purchases
 ADD COLUMN square_merchant_id text,
 ADD COLUMN square_location_id text,
 ADD COLUMN square_link_id text UNIQUE,
 ADD COLUMN square_checkout_url text,
 ADD COLUMN review_reason text;
-- At most one unresolved checkout per request. A review must be resolved by support.
CREATE UNIQUE INDEX chef_connection_one_open_checkout
 ON public.chef_connection_purchases(request_id)
 WHERE status='pending' AND square_merchant_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.reserve_marketplace_checkout(p_customer uuid,p_request uuid,p_merchant text,p_location text)
RETURNS public.chef_connection_purchases LANGUAGE plpgsql SET search_path TO '' AS $fn$
DECLARE r public.chef_connection_requests%ROWTYPE; p public.chef_connection_purchases%ROWTYPE; opts record;
BEGIN
 SELECT * INTO r FROM public.chef_connection_requests WHERE id=p_request AND customer_id=p_customer FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Request unavailable' USING ERRCODE='42501'; END IF;
 IF r.status<>'open' THEN RAISE EXCEPTION 'Request closed' USING ERRCODE='22023'; END IF;
 SELECT * INTO p FROM public.chef_connection_purchases WHERE request_id=p_request AND status IN ('pending','review') AND square_merchant_id IS NOT NULL ORDER BY (status='review') DESC,created_at LIMIT 1;
 IF FOUND THEN
  IF p.square_merchant_id<>p_merchant OR p.square_location_id<>p_location OR p.status='review' THEN RAISE EXCEPTION 'Existing payment requires review' USING ERRCODE='22023'; END IF;
  RETURN p;
 END IF;
 SELECT * INTO opts FROM public.marketplace_connection_options(p_customer) WHERE request_id=p_request;
 IF NOT FOUND OR opts.remaining<>0 OR jsonb_array_length(opts.candidates)=0 THEN RAISE EXCEPTION 'Use remaining credits or choose an available professional first' USING ERRCODE='22023'; END IF;
 INSERT INTO public.chef_connection_purchases(request_id,request_category,square_merchant_id,square_location_id)
 VALUES(r.id,r.category,p_merchant,p_location) RETURNING * INTO p;
 RETURN p;
END $fn$;
REVOKE ALL ON FUNCTION public.reserve_marketplace_checkout(uuid,uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_marketplace_checkout(uuid,uuid,text,text) TO service_role;

-- Trusted server only; no client may set payment evidence. Review/refunded never auto-reopen.
CREATE OR REPLACE FUNCTION public.record_marketplace_payment(p_purchase uuid,p_order text,p_payment text,p_state text,p_reason text)
RETURNS text LANGUAGE plpgsql SET search_path TO '' AS $fn$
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
    AND (r.category=ANY(pp.services) OR (r.category='private-chef' AND pp.professional_type='chef'))
    AND NOT EXISTS (SELECT 1 FROM public.talent_profiles t WHERE t.account_id=pp.account_id AND t.application_status='REMOVED')
    AND NOT EXISTS (SELECT 1 FROM public.chef_connection_members m WHERE m.request_id=r.id AND m.provider_id=pp.id)
 )) THEN target:='review'; p_reason:='No eligible professional remains; support review required.'; END IF;
 UPDATE public.chef_connection_purchases SET status=target,square_payment_id=p_payment,verified_at=coalesce(verified_at,now()),review_reason=p_reason WHERE id=p_purchase;
 RETURN target;
END $fn$;
REVOKE ALL ON FUNCTION public.record_marketplace_payment(uuid,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_marketplace_payment(uuid,text,text,text,text) TO service_role;
