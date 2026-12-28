-- Rollback-only, simulated payment evidence; no processor call, accounts, messages or notifications.
DO $test$
DECLARE buyer uuid; owner_id uuid; rid uuid; cat text; stored text; before_count integer; batch uuid; matching uuid; wrong uuid; opt record; result_row record; i integer:=0;
BEGIN
 SELECT u.id INTO buyer FROM auth.users u WHERE u.email_confirmed_at IS NOT NULL ORDER BY u.id LIMIT 1;
 SELECT u.id INTO owner_id FROM auth.users u WHERE u.email_confirmed_at IS NOT NULL AND u.id<>buyer AND NOT EXISTS (SELECT 1 FROM public.talent_profiles t WHERE t.account_id=u.id AND t.application_status='REMOVED') ORDER BY u.id LIMIT 1;
 IF buyer IS NULL OR owner_id IS NULL THEN RAISE EXCEPTION 'Need two existing confirmed accounts for rollback fixture'; END IF;
 SELECT count(*) INTO before_count FROM public.chef_connection_requests;
 BEGIN
  INSERT INTO public.provider_profiles(display_name,professional_type,services,city,bio,contact_name,contact_email,status,account_id,card_number)
   VALUES('Rollback excluded provider','culinary-business',ARRAY['unrelated'],'Test','Test fixture','Test fixture','test@example.invalid','active',owner_id,-910000) RETURNING id INTO wrong;
  FOREACH cat IN ARRAY ARRAY['private-chef','catering','meal-prep','food-truck','experience','class','event-staffing','culinary-business'] LOOP
   i:=i+1;
   INSERT INTO public.chef_connection_requests(customer_id,subject,details,category) VALUES(buyer,'Rollback category fixture','Test only; never sent',cat) RETURNING id,category INTO rid,stored;
   IF stored<>cat THEN RAISE EXCEPTION 'Category not persisted'; END IF;
   INSERT INTO public.provider_profiles(display_name,professional_type,services,city,bio,contact_name,contact_email,status,account_id,card_number)
   VALUES('Rollback matching provider '||i,'culinary-business',ARRAY[cat],'Test','Test fixture','Test fixture','test@example.invalid','active',owner_id,-910000-i) RETURNING id INTO matching;
   IF cat<>'private-chef' THEN
    BEGIN
     INSERT INTO public.chef_connection_purchases(request_id,request_category) VALUES(rid,'private-chef');
     RAISE EXCEPTION 'Mismatched purchase category allowed';
    EXCEPTION WHEN foreign_key_violation THEN NULL;
    END;
   END IF;
   SELECT * INTO opt FROM public.marketplace_connection_options(buyer) WHERE request_id=rid;
   IF opt.remaining<>0 OR NOT (opt.candidates @> jsonb_build_array(jsonb_build_object('id',matching))) OR opt.candidates @> jsonb_build_array(jsonb_build_object('id',wrong)) THEN RAISE EXCEPTION 'Incorrect available providers or credits for %',cat; END IF;
   SELECT * INTO result_row FROM public.allocate_chef_connection(buyer,rid,matching);
   IF result_row.result<>'purchase_required' THEN RAISE EXCEPTION 'Unpaid allocation for %',cat; END IF;
   INSERT INTO public.chef_connection_purchases(request_id,request_category) VALUES(rid,cat) RETURNING id INTO batch;
   UPDATE public.chef_connection_purchases SET status='paid',square_order_id='fixture-'||batch,square_payment_id='fixture-payment-'||batch,verified_at=now() WHERE id=batch;
   BEGIN
    PERFORM public.allocate_chef_connection(buyer,rid,wrong);
    RAISE EXCEPTION 'Mismatched provider allocated for %',cat;
   EXCEPTION WHEN invalid_parameter_value THEN NULL;
   END;
   SELECT * INTO result_row FROM public.allocate_chef_connection(buyer,rid,matching);
   IF result_row.result<>'connected' OR result_row.remaining<>3 THEN RAISE EXCEPTION 'Category allocation failed for %',cat; END IF;
   SELECT * INTO opt FROM public.marketplace_connection_options(buyer) WHERE request_id=rid;
   IF opt.remaining<>3 OR opt.candidates @> jsonb_build_array(jsonb_build_object('id',matching)) THEN RAISE EXCEPTION 'Incorrect remaining credits or duplicate match for %',cat; END IF;
   UPDATE public.chef_connection_purchases SET status='refunded' WHERE id=batch;
   SELECT * INTO opt FROM public.marketplace_connection_options(buyer) WHERE request_id=rid;
   IF opt.remaining<>0 THEN RAISE EXCEPTION 'Refunded credits available'; END IF;
  END LOOP;
  BEGIN
   INSERT INTO public.chef_connection_requests(customer_id,subject,category) VALUES(buyer,'Invalid fixture','invalid');
   RAISE EXCEPTION 'Invalid category allowed';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  RAISE EXCEPTION 'rollback' USING ERRCODE='P0999';
 EXCEPTION WHEN SQLSTATE 'P0999' THEN NULL;
 END;
 IF (SELECT count(*) FROM public.chef_connection_requests)<>before_count THEN RAISE EXCEPTION 'Fixture leaked'; END IF;
END $test$;
SELECT 'PASS: all 8 categories, eligible service matching, pending/unpaid denial, verified credits, cross-category denial, refund revocation, rollback' AS result;