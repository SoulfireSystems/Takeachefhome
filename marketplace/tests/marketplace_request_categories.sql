DO $test$
DECLARE buyer uuid; rid uuid; cat text; stored text; before_count integer;
BEGIN
 SELECT id INTO buyer FROM auth.users WHERE email_confirmed_at IS NOT NULL ORDER BY id LIMIT 1;
 IF buyer IS NULL THEN RAISE EXCEPTION 'No confirmed account for rollback fixture'; END IF;
 SELECT count(*) INTO before_count FROM public.chef_connection_requests;
 BEGIN
  FOREACH cat IN ARRAY ARRAY['private-chef','catering','meal-prep','food-truck','experience','class','event-staffing','culinary-business'] LOOP
   INSERT INTO public.chef_connection_requests(customer_id,subject,details,category) VALUES(buyer,'Rollback category fixture','Test only; never sent',cat) RETURNING id,category INTO rid,stored;
   IF stored<>cat THEN RAISE EXCEPTION 'Category not persisted'; END IF;
   IF cat<>'private-chef' THEN
    BEGIN
     INSERT INTO public.chef_connection_purchases(request_id) VALUES(rid);
     RAISE EXCEPTION 'Unapproved fee allowed for %',cat;
    EXCEPTION WHEN foreign_key_violation THEN NULL;
    END;
   END IF;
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
SELECT 'PASS: 8 categories persisted; all 7 non-chef purchases rejected; invalid category rejected; no fixtures retained' AS result;