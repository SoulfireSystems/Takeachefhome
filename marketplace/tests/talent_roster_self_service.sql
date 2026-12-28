-- Run as database owner. All fictional listings and Passports are rolled back; no real messages or payments.
DO $test$
DECLARE a uuid; b uuid; t uuid; listing uuid; same uuid; baseline integer; talent_count integer; status_now text;
BEGIN
 SELECT id INTO a FROM auth.users u WHERE email_confirmed_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.talent_profiles t WHERE t.account_id=u.id) AND NOT EXISTS(SELECT 1 FROM public.provider_profiles p WHERE p.account_id=u.id) ORDER BY id LIMIT 1;
 SELECT id INTO b FROM auth.users u WHERE email_confirmed_at IS NOT NULL AND u.id<>a AND NOT EXISTS(SELECT 1 FROM public.talent_profiles t WHERE t.account_id=u.id) ORDER BY id LIMIT 1;
 IF a IS NULL OR b IS NULL THEN RAISE EXCEPTION 'Need two confirmed fixture account IDs'; END IF;
 IF has_function_privilege('anon','public.save_talent_listing(uuid,text,text,text,text,text,text,text,text[])','EXECUTE') OR has_function_privilege('authenticated','public.save_talent_listing(uuid,text,text,text,text,text,text,text,text[])','EXECUTE') OR NOT has_function_privilege('service_role','public.save_talent_listing(uuid,text,text,text,text,text,text,text,text[])','EXECUTE') THEN RAISE EXCEPTION 'Wrong RPC permissions'; END IF;
 SELECT count(*) INTO baseline FROM public.provider_profiles;
 SELECT count(*) INTO talent_count FROM public.talent_profiles;
 BEGIN
  INSERT INTO public.talent_profiles(account_id,first_name,last_name,email,phone,primary_role,city,state,zip,travel_radius,overnight_travel,years_experience,earliest_start,talent_categories,opportunity_types,availability,communications_consent,application_status)
  VALUES(a,'Fixture','Person','roster-fixture@example.invalid','555-0100','Bartender','Raleigh','NC','27601','Local','No','5','Now',ARRAY['foh'],ARRAY['Event Work'],ARRAY['Weekends'],true,'PROFILE INCOMPLETE') RETURNING id INTO t;
  SET LOCAL ROLE service_role;
  listing:=public.save_talent_listing(a,'roster-fixture@example.invalid','save','Fixture Hospitality','Bartender','Raleigh','NC','Independent hospitality service fixture.',ARRAY['event-staffing','culinary-business']);
  IF NOT EXISTS(SELECT 1 FROM public.provider_profiles WHERE id=listing AND talent_profile_id=t AND account_id=a AND status='inactive' AND professional_type='culinary-business' AND profile_image_url IS NULL) THEN RAISE EXCEPTION 'Draft did not persist privately'; END IF;
  same:=public.save_talent_listing(a,'roster-fixture@example.invalid','publish','Fixture Hospitality','Bartender','Raleigh','NC','Independent hospitality service fixture.',ARRAY['event-staffing','culinary-business']);
  IF same<>listing OR NOT EXISTS(SELECT 1 FROM public.provider_profiles WHERE id=listing AND status='active' AND 'event-staffing'=ANY(services)) THEN RAISE EXCEPTION 'Publishing did not reuse draft'; END IF;
  BEGIN
   PERFORM public.save_talent_listing(b,'roster-fixture@example.invalid','publish','Imposter','Bartender','Raleigh','NC','Independent hospitality service fixture.',ARRAY['event-staffing']);
   RAISE EXCEPTION 'Wrong account was allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
   PERFORM public.save_talent_listing(a,'roster-fixture@example.invalid','publish','Fixture','Bartender','Raleigh','NC','Independent hospitality service fixture.',ARRAY['unknown']);
   RAISE EXCEPTION 'Invalid category accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  PERFORM public.save_talent_listing(a,'roster-fixture@example.invalid','pause','','','','','',ARRAY[]::text[]);
  IF NOT EXISTS(SELECT 1 FROM public.provider_profiles WHERE id=listing AND status='inactive') THEN RAISE EXCEPTION 'Pause failed'; END IF;
  PERFORM public.save_talent_listing(a,'roster-fixture@example.invalid','publish','Fixture Hospitality','Bartender','Raleigh','NC','Independent hospitality service fixture.',ARRAY['event-staffing']);
  UPDATE public.talent_profiles SET application_status='REMOVED' WHERE id=t;
  IF NOT EXISTS(SELECT 1 FROM public.provider_profiles WHERE id=listing AND status='inactive' AND owner_paused) THEN RAISE EXCEPTION 'Removed Talent remained public'; END IF;
  BEGIN
   PERFORM public.save_talent_listing(a,'roster-fixture@example.invalid','publish','Fixture Hospitality','Bartender','Raleigh','NC','Independent hospitality service fixture.',ARRAY['event-staffing']);
   RAISE EXCEPTION 'Removed member republished';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;
  RAISE EXCEPTION 'rollback expected' USING ERRCODE='P0999';
 EXCEPTION WHEN SQLSTATE 'P0999' THEN NULL;
 END;
 IF (SELECT count(*) FROM public.provider_profiles)<>baseline OR (SELECT count(*) FROM public.talent_profiles)<>talent_count THEN RAISE EXCEPTION 'Fixture leaked'; END IF;
END $test$;
SELECT 'PASS: private draft, publish same card, non-chef category, cross-account denial, invalid category denial, pause, moderation, no fixtures retained' AS result;