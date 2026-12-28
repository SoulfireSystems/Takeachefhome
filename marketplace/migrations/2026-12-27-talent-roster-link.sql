-- Reuse the existing provider profile and Card #; source Passport is an explicit ownership link.
ALTER TABLE public.provider_profiles ADD COLUMN talent_profile_id uuid UNIQUE REFERENCES public.talent_profiles(id);
-- Source-linked listings must have an account; existing legacy cards remain untouched.
ALTER TABLE public.provider_profiles ADD CONSTRAINT talent_listing_account_required CHECK (talent_profile_id IS NULL OR account_id IS NOT NULL);
CREATE OR REPLACE FUNCTION public.save_talent_listing(p_account uuid,p_email text,p_action text,p_name text,p_title text,p_city text,p_state text,p_bio text,p_services text[])
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path TO '' AS $function$
DECLARE t public.talent_profiles%ROWTYPE; p public.provider_profiles%ROWTYPE; new_id uuid; next_card bigint; kind text;
BEGIN
 SELECT * INTO t FROM public.talent_profiles WHERE account_id=p_account AND lower(trim(email))=lower(trim(p_email)) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Connected Passport required' USING ERRCODE='42501'; END IF;
 IF t.application_status NOT IN ('ACTIVE','APPROVED','AVAILABLE NOW','MATCHED','BOOKED') THEN RAISE EXCEPTION 'Complete your Passport or resolve its review status first' USING ERRCODE='42501'; END IF;
 -- Serialize card issuance with existing writers; one listing per source Passport.
 LOCK TABLE public.provider_profiles IN SHARE ROW EXCLUSIVE MODE;
 SELECT * INTO p FROM public.provider_profiles WHERE talent_profile_id=t.id FOR UPDATE;
 IF FOUND AND (p.account_id IS DISTINCT FROM p_account OR p.owner_paused OR p.status='rejected' OR p.card_number=1) THEN RAISE EXCEPTION 'Listing unavailable' USING ERRCODE='42501'; END IF;
 IF p_action='pause' THEN
   IF p.id IS NULL THEN RAISE EXCEPTION 'No listing to pause' USING ERRCODE='22023'; END IF;
   UPDATE public.provider_profiles SET status='inactive',updated_at=now() WHERE id=p.id;
   RETURN p.id;
 END IF;
 IF p_action NOT IN ('save','publish') THEN RAISE EXCEPTION 'Invalid action' USING ERRCODE='22023'; END IF;
 IF p_name IS NULL OR length(trim(p_name)) NOT BETWEEN 2 AND 100 OR p_title IS NULL OR length(trim(p_title)) NOT BETWEEN 2 AND 100 OR p_city IS NULL OR length(trim(p_city)) NOT BETWEEN 2 AND 100 OR p_state IS NULL OR p_state !~ '^[A-Z]{2}$' OR p_bio IS NULL OR length(trim(p_bio)) NOT BETWEEN 20 AND 1200 OR p_services IS NULL OR cardinality(p_services) NOT BETWEEN 1 AND 8 OR array_position(p_services,NULL) IS NOT NULL OR NOT p_services <@ ARRAY['private-chef','catering','meal-prep','food-truck','experience','class','event-staffing','culinary-business']::text[] THEN RAISE EXCEPTION 'Invalid listing fields' USING ERRCODE='22023'; END IF;
 IF p_name ~* '(https?://|<[^>]+>|@)' OR p_title ~* '(https?://|<[^>]+>|@)' THEN RAISE EXCEPTION 'Use a professional name and title' USING ERRCODE='22023'; END IF;
 kind:=CASE WHEN 'private-chef'=ANY(p_services) THEN 'chef' WHEN 'catering'=ANY(p_services) THEN 'caterer' WHEN 'meal-prep'=ANY(p_services) THEN 'meal-prep' WHEN 'food-truck'=ANY(p_services) THEN 'food-truck' WHEN 'class'=ANY(p_services) THEN 'instructor' ELSE 'culinary-business' END;
 IF p.id IS NULL THEN
   -- Existing provider records are not claimed via an email match; founder uses separate explicit owner claim.
   IF t.talent_id='TCH-DECC810D' OR EXISTS(SELECT 1 FROM public.provider_profiles WHERE account_id=p_account OR lower(trim(contact_email))=lower(trim(p_email))) THEN RAISE EXCEPTION 'Existing listing requires ownership reconciliation' USING ERRCODE='23505'; END IF;
   SELECT greatest(coalesce(max(card_number),1),1)+1 INTO next_card FROM public.provider_profiles;
   INSERT INTO public.provider_profiles(talent_profile_id,account_id,card_number,display_name,professional_title,professional_type,services,city,state,bio,contact_name,contact_email,status)
   VALUES(t.id,p_account,next_card,trim(p_name),trim(p_title),kind,p_services,trim(p_city),p_state,trim(p_bio),trim(t.first_name||' '||t.last_name),lower(trim(p_email)),CASE WHEN p_action='publish' THEN 'active' ELSE 'inactive' END) RETURNING id INTO new_id;
 ELSE
   UPDATE public.provider_profiles SET display_name=trim(p_name),professional_title=trim(p_title),professional_type=kind,services=p_services,city=trim(p_city),state=p_state,bio=trim(p_bio),status=CASE WHEN p_action='publish' THEN 'active' ELSE 'inactive' END,updated_at=now() WHERE id=p.id RETURNING id INTO new_id;
 END IF;
 RETURN new_id;
END $function$;
REVOKE ALL ON FUNCTION public.save_talent_listing(uuid,text,text,text,text,text,text,text,text[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_talent_listing(uuid,text,text,text,text,text,text,text,text[]) TO service_role;
-- A removed/ineligible Passport must not continue advertising its source-linked listing.
CREATE OR REPLACE FUNCTION public.pause_ineligible_talent_listing() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path TO '' AS $function$
BEGIN
 IF NEW.application_status NOT IN ('ACTIVE','APPROVED','AVAILABLE NOW','MATCHED','BOOKED') OR NEW.account_id IS DISTINCT FROM OLD.account_id THEN
   UPDATE public.provider_profiles SET status='inactive',updated_at=now() WHERE talent_profile_id=NEW.id AND status='active';
 END IF;
 IF NEW.application_status='REMOVED' AND NEW.account_id IS NOT NULL THEN
   UPDATE public.provider_profiles SET owner_paused=true,updated_at=now() WHERE account_id=NEW.account_id AND card_number<>1;
 END IF;
 RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION public.pause_ineligible_talent_listing() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pause_ineligible_talent_listing() TO service_role;
CREATE TRIGGER pause_ineligible_talent_listing AFTER UPDATE OF application_status,account_id ON public.talent_profiles FOR EACH ROW EXECUTE FUNCTION public.pause_ineligible_talent_listing();
