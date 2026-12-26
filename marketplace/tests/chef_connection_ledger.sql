-- Run as database owner ONLY against the migrated database. Every fixture is rolled back
-- inside the exception subtransaction; no auth accounts, payments or notifications created.
DO $test$
DECLARE buyer uuid; chef_owner uuid; req uuid; batch uuid; chefs uuid[]:='{}'; p uuid;
        r record; original uuid; i integer; before_count integer;
BEGIN
 SELECT id INTO buyer FROM auth.users WHERE email_confirmed_at IS NOT NULL ORDER BY id LIMIT 1;
 SELECT id INTO chef_owner FROM auth.users WHERE email_confirmed_at IS NOT NULL AND id<>buyer ORDER BY id LIMIT 1;
 IF buyer IS NULL OR chef_owner IS NULL THEN RAISE EXCEPTION 'Need two existing confirmed account IDs for foreign-key fixture'; END IF;
 SELECT count(*) INTO before_count FROM public.chef_connection_requests;
 BEGIN
  INSERT INTO public.chef_connection_requests(customer_id,subject) VALUES (buyer,'Rollback-only connection test') RETURNING id INTO req;
  FOR i IN 1..5 LOOP
   INSERT INTO public.provider_profiles(display_name,professional_type,services,city,bio,contact_name,contact_email,status,account_id,card_number)
   VALUES('Rollback-only chef '||i,'chef',ARRAY['private-chef'],'Test','Test fixture','Test fixture','test@example.invalid','active',chef_owner,-900000-i)
   RETURNING id INTO p;
   chefs:=array_append(chefs,p);
  END LOOP;
  SELECT * INTO r FROM public.allocate_chef_connection(buyer,req,chefs[1]);
  IF r.result<>'purchase_required' OR r.remaining<>0 THEN RAISE EXCEPTION 'Unpaid request allocated a slot'; END IF;
  INSERT INTO public.chef_connection_purchases(request_id) VALUES(req) RETURNING id INTO batch;
  SELECT * INTO r FROM public.allocate_chef_connection(buyer,req,chefs[1]);
  IF r.result<>'purchase_required' THEN RAISE EXCEPTION 'Pending order allocated a slot'; END IF;
  -- Simulated verified payment evidence is strictly transaction-local; no processor call.
  UPDATE public.chef_connection_purchases SET status='paid',square_order_id='fixture-'||batch,square_payment_id='fixture-payment-'||batch,verified_at=now() WHERE id=batch;
  FOR i IN 1..4 LOOP
   SELECT * INTO r FROM public.allocate_chef_connection(buyer,req,chefs[i]);
   IF r.result<>'connected' OR r.remaining<>4-i THEN RAISE EXCEPTION 'Incorrect credit count at %',i; END IF;
   IF i=1 THEN original:=r.conversation_id; END IF;
  END LOOP;
  SELECT * INTO r FROM public.allocate_chef_connection(buyer,req,chefs[1]);
  IF r.result<>'already_connected' OR r.conversation_id<>original OR r.remaining<>0 THEN RAISE EXCEPTION 'Repeat connection consumed another slot'; END IF;
  SELECT * INTO r FROM public.allocate_chef_connection(buyer,req,chefs[5]);
  IF r.result<>'purchase_required' THEN RAISE EXCEPTION 'Fifth chef allowed without another purchase'; END IF;
  BEGIN
   PERFORM public.allocate_chef_connection(chef_owner,req,chefs[5]);
   RAISE EXCEPTION 'Wrong account accessed another request';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  INSERT INTO public.chef_connection_purchases(request_id) VALUES(req) RETURNING id INTO batch;
  UPDATE public.chef_connection_purchases SET status='paid',square_order_id='fixture-'||batch,square_payment_id='fixture-payment-'||batch,verified_at=now() WHERE id=batch;
  UPDATE public.provider_profiles SET owner_paused=true WHERE id=chefs[5];
  BEGIN
   PERFORM public.allocate_chef_connection(buyer,req,chefs[5]);
   RAISE EXCEPTION 'Paused provider allocated';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  UPDATE public.provider_profiles SET owner_paused=false WHERE id=chefs[5];
  SELECT * INTO r FROM public.allocate_chef_connection(buyer,req,chefs[5]);
  IF r.result<>'connected' OR r.remaining<>3 THEN RAISE EXCEPTION 'Second purchase did not grant four new slots'; END IF;
  RAISE EXCEPTION 'rollback-success' USING ERRCODE='P0999';
 EXCEPTION WHEN SQLSTATE 'P0999' THEN NULL;
 END;
 IF (SELECT count(*) FROM public.chef_connection_requests)<>before_count THEN RAISE EXCEPTION 'Fixture not rolled back'; END IF;
END
$test$;
SELECT 'PASS: unpaid/pending denied; four credits; duplicate reused; fifth blocked; owner and pause checked; second purchase; fixtures rolled back' AS result;
