-- Keep the existing ledger and enforce matching service categories for each $5 purchase.
ALTER TABLE public.chef_connection_purchases DROP CONSTRAINT chef_connection_purchases_request_category_check,
 ADD CONSTRAINT chef_connection_purchases_request_category_check CHECK (request_category IN ('private-chef','catering','meal-prep','food-truck','experience','class','event-staffing','culinary-business'));
CREATE OR REPLACE FUNCTION public.allocate_chef_connection(p_customer uuid, p_request uuid, p_provider uuid)
 RETURNS TABLE(result text, conversation_id uuid, remaining integer)
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE req public.chef_connection_requests%ROWTYPE;
        existing_member public.chef_connection_members%ROWTYPE;
        selected_purchase uuid;
        selected_slot smallint;
        new_conversation uuid;
BEGIN
 SELECT * INTO req FROM public.chef_connection_requests r
 WHERE r.id=p_request AND r.customer_id=p_customer FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Request not found' USING ERRCODE='42501'; END IF;
 IF req.status <> 'open' THEN RAISE EXCEPTION 'Request closed' USING ERRCODE='22023'; END IF;

 SELECT * INTO existing_member FROM public.chef_connection_members m WHERE m.request_id=p_request AND m.provider_id=p_provider;
 IF FOUND THEN
   result:='already_connected';conversation_id:=existing_member.conversation_id;
 ELSE
   -- No credit is used for a paused, unpublished, unlinkable or self-owned provider.
   PERFORM 1 FROM public.provider_profiles p WHERE p.id=p_provider AND p.status='active'
       AND NOT coalesce(p.owner_paused,false) AND p.account_id IS NOT NULL
       AND p.account_id <> p_customer AND (req.category=ANY(p.services) OR (req.category='private-chef' AND p.professional_type='chef'))
       AND NOT EXISTS (SELECT 1 FROM public.talent_profiles t WHERE t.account_id=p.account_id AND t.application_status='REMOVED') FOR SHARE;
   IF NOT FOUND THEN RAISE EXCEPTION 'Professional is not available for this service category' USING ERRCODE='22023'; END IF;
   SELECT p.id,s.n::smallint INTO selected_purchase,selected_slot
   FROM public.chef_connection_purchases p CROSS JOIN generate_series(1,4) s(n)
   WHERE p.request_id=p_request AND p.request_category=req.category AND p.status='paid' AND NOT EXISTS
     (SELECT 1 FROM public.chef_connection_members m WHERE m.purchase_id=p.id AND m.slot=s.n)
   ORDER BY p.created_at,p.id,s.n LIMIT 1 FOR UPDATE OF p;
   IF NOT FOUND THEN
     result:='purchase_required';conversation_id:=NULL;remaining:=0;RETURN NEXT;RETURN;
   END IF;
   INSERT INTO public.account_conversations(customer_id,provider_id,subject,lane)
   VALUES(p_customer,p_provider,req.subject,'food-service') RETURNING id INTO new_conversation;
   INSERT INTO public.chef_connection_members(request_id,purchase_id,provider_id,conversation_id,slot)
   VALUES(p_request,selected_purchase,p_provider,new_conversation,selected_slot);
   result:='connected';conversation_id:=new_conversation;
 END IF;
 SELECT count(*)::integer INTO remaining
 FROM public.chef_connection_purchases p CROSS JOIN generate_series(1,4) s(n)
 WHERE p.request_id=p_request AND p.request_category=req.category AND p.status='paid' AND NOT EXISTS
 (SELECT 1 FROM public.chef_connection_members m WHERE m.purchase_id=p.id AND m.slot=s.n);
 RETURN NEXT;
END;
$function$
;

-- One server-only read of exact verified credits and available matching public cards.
CREATE OR REPLACE FUNCTION public.marketplace_connection_options(p_customer uuid)
RETURNS TABLE(request_id uuid, remaining integer, candidates jsonb)
LANGUAGE sql STABLE SET search_path TO ''
AS $fn$
 SELECT r.id, 
  (SELECT count(*)::integer FROM public.chef_connection_purchases p CROSS JOIN generate_series(1,4) s(n)
    WHERE p.request_id=r.id AND p.request_category=r.category AND p.status='paid'
    AND NOT EXISTS (SELECT 1 FROM public.chef_connection_members m WHERE m.purchase_id=p.id AND m.slot=s.n)),
  coalesce((SELECT jsonb_agg(to_jsonb(a)) FROM (
    SELECT p.id, coalesce(nullif(p.card_name,''),p.display_name) AS name,p.city,p.state
    FROM public.provider_profiles p
    WHERE r.status='open' AND p.status='active' AND NOT coalesce(p.owner_paused,false)
      AND p.account_id IS NOT NULL AND p.account_id<>p_customer
      AND (r.category=ANY(p.services) OR (r.category='private-chef' AND p.professional_type='chef'))
      AND NOT EXISTS (SELECT 1 FROM public.talent_profiles t WHERE t.account_id=p.account_id AND t.application_status='REMOVED')
      AND NOT EXISTS (SELECT 1 FROM public.chef_connection_members m WHERE m.request_id=r.id AND m.provider_id=p.id)
    ORDER BY p.display_name,p.id LIMIT 100
  ) a),'[]'::jsonb)
 FROM public.chef_connection_requests r WHERE r.customer_id=p_customer
 ORDER BY r.created_at DESC LIMIT 50
$fn$;
REVOKE ALL ON FUNCTION public.marketplace_connection_options(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.marketplace_connection_options(uuid) TO service_role;
