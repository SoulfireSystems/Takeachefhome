-- Rollback-only database fixture. No Square network calls or lasting account records.
DO $test$
DECLARE buyer uuid; worker uuid; rid uuid; provider uuid; p public.chef_connection_purchases%ROWTYPE; retry public.chef_connection_purchases%ROWTYPE; state text; opts record;
BEGIN
 SELECT u.id INTO buyer FROM auth.users u WHERE u.email_confirmed_at IS NOT NULL ORDER BY u.id LIMIT 1;
 SELECT u.id INTO worker FROM auth.users u WHERE u.email_confirmed_at IS NOT NULL AND u.id<>buyer AND NOT EXISTS(SELECT 1 FROM public.talent_profiles t WHERE t.account_id=u.id AND t.application_status='REMOVED') ORDER BY u.id LIMIT 1;
 IF buyer IS NULL OR worker IS NULL THEN RAISE EXCEPTION 'Missing existing FK identities'; END IF;
 BEGIN
  INSERT INTO public.chef_connection_requests(customer_id,subject,category) VALUES(buyer,'Rollback Square test','meal-prep') RETURNING id INTO rid;
  INSERT INTO public.provider_profiles(display_name,professional_type,services,city,bio,contact_name,contact_email,status,account_id,card_number)
   VALUES('Rollback Square professional','meal-prep',ARRAY['meal-prep'],'Test','Test fixture','Test fixture','test@example.invalid','active',worker,-920001) RETURNING id INTO provider;
  BEGIN
   PERFORM public.reserve_marketplace_checkout(worker,rid,'fixture-merchant','fixture-location');
   RAISE EXCEPTION 'Cross-account checkout allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  p:=public.reserve_marketplace_checkout(buyer,rid,'fixture-merchant','fixture-location');
  retry:=public.reserve_marketplace_checkout(buyer,rid,'fixture-merchant','fixture-location');
  IF p.id<>retry.id THEN RAISE EXCEPTION 'Duplicate pending checkout'; END IF;
  UPDATE public.chef_connection_purchases SET square_order_id='fixture-order-'||p.id WHERE id=p.id;
  state:=public.record_marketplace_payment(p.id,'wrong-order','fixture-pay-'||p.id,'paid',NULL);
  IF state<>'mismatch' THEN RAISE EXCEPTION 'Wrong order accepted'; END IF;
  state:=public.record_marketplace_payment(p.id,'fixture-order-'||p.id,'fixture-pay-'||p.id,'paid',NULL);
  IF state<>'paid' THEN RAISE EXCEPTION 'Verified evidence failed'; END IF;
  SELECT * INTO opts FROM public.marketplace_connection_options(buyer) WHERE request_id=rid;
  IF opts.remaining<>4 THEN RAISE EXCEPTION 'Verified purchase incorrect credits'; END IF;
  BEGIN
   PERFORM public.reserve_marketplace_checkout(buyer,rid,'fixture-merchant','fixture-location');
   RAISE EXCEPTION 'Checkout allowed with remaining credits';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  state:=public.record_marketplace_payment(p.id,'fixture-order-'||p.id,'fixture-pay-'||p.id,'refunded','Fixture refund');
  IF state<>'refunded' THEN RAISE EXCEPTION 'Refund transition failed'; END IF;
  state:=public.record_marketplace_payment(p.id,'fixture-order-'||p.id,'fixture-pay-'||p.id,'paid',NULL);
  IF state<>'refunded' THEN RAISE EXCEPTION 'Late paid event revived refunded credits'; END IF;
  SELECT * INTO opts FROM public.marketplace_connection_options(buyer) WHERE request_id=rid;
  IF opts.remaining<>0 THEN RAISE EXCEPTION 'Refunded credits remain'; END IF;
  retry:=public.reserve_marketplace_checkout(buyer,rid,'fixture-merchant','fixture-location');
  UPDATE public.chef_connection_purchases SET square_order_id='fixture-order-'||retry.id WHERE id=retry.id;
  UPDATE public.provider_profiles SET owner_paused=true WHERE id=provider;
  state:=public.record_marketplace_payment(retry.id,'fixture-order-'||retry.id,'fixture-pay-'||retry.id,'paid',NULL);
  IF state<>'review' THEN RAISE EXCEPTION 'Unavailable provider allowed payment allocation'; END IF;
  RAISE EXCEPTION 'rollback' USING ERRCODE='P0999';
 EXCEPTION WHEN SQLSTATE 'P0999' THEN NULL; END;
END $test$;
SELECT 'PASS: owner, retry identity, receipt binding, $5 four credits, refund revocation, replay protection, unavailable provider review; rolled back' AS result;