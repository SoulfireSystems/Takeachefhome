-- City/state are required for new paid connections; existing records remain unchanged.
alter table public.chef_connection_requests add column service_city text check(length(btrim(service_city)) between 2 and 100), add column service_state text check(service_state ~ '^[A-Z]{2}$'), add column preferred_provider_id uuid references public.provider_profiles(id) on delete set null;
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
       AND p.account_id <> p_customer AND req.service_city IS NOT NULL AND req.service_state IS NOT NULL AND upper(btrim(p.state))=req.service_state AND lower(btrim(p.city))=lower(btrim(req.service_city)) AND (req.category=ANY(p.services) OR (req.category='private-chef' AND p.professional_type='chef'))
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
CREATE OR REPLACE FUNCTION public.marketplace_connection_options(p_customer uuid)
 RETURNS TABLE(request_id uuid, remaining integer, candidates jsonb)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 SELECT r.id, 
  (SELECT count(*)::integer FROM public.chef_connection_purchases p CROSS JOIN generate_series(1,4) s(n)
    WHERE p.request_id=r.id AND p.request_category=r.category AND p.status='paid'
    AND NOT EXISTS (SELECT 1 FROM public.chef_connection_members m WHERE m.purchase_id=p.id AND m.slot=s.n)),
  coalesce((SELECT jsonb_agg(to_jsonb(a)) FROM (
    SELECT p.id, coalesce(nullif(p.card_name,''),p.display_name) AS name,p.city,p.state
    FROM public.provider_profiles p
    WHERE r.status='open' AND p.status='active' AND NOT coalesce(p.owner_paused,false)
      AND p.account_id IS NOT NULL AND p.account_id<>p_customer AND r.service_city IS NOT NULL AND r.service_state IS NOT NULL AND upper(btrim(p.state))=r.service_state AND lower(btrim(p.city))=lower(btrim(r.service_city))
      AND (r.category=ANY(p.services) OR (r.category='private-chef' AND p.professional_type='chef'))
      AND NOT EXISTS (SELECT 1 FROM public.talent_profiles t WHERE t.account_id=p.account_id AND t.application_status='REMOVED')
      AND NOT EXISTS (SELECT 1 FROM public.chef_connection_members m WHERE m.request_id=r.id AND m.provider_id=p.id)
    ORDER BY (p.id=r.preferred_provider_id) DESC NULLS LAST,p.display_name,p.id LIMIT 100
  ) a),'[]'::jsonb)
 FROM public.chef_connection_requests r WHERE r.customer_id=p_customer
 ORDER BY r.created_at DESC LIMIT 50
$function$
;
create function public.send_marketplace_message(p_sender uuid,p_conversation uuid,p_body text) returns uuid language plpgsql set search_path='' as $$
declare c public.account_conversations%rowtype; m public.chef_connection_members%rowtype; sender_is_provider boolean; mid uuid;
begin
 if p_body is null or length(btrim(p_body)) not between 1 and 2000 then raise exception 'Invalid message' using errcode='22023';end if;
 select * into c from public.account_conversations where id=p_conversation for update;
 if not found or c.customer_blocked or c.provider_blocked then raise exception 'Conversation unavailable' using errcode='42501';end if;
 select * into m from public.chef_connection_members where conversation_id=p_conversation;
 if not found or c.provider_id<>m.provider_id then raise exception 'Conversation unavailable' using errcode='42501';end if;
 select exists(select 1 from public.provider_profiles p where p.id=m.provider_id and p.account_id=p_sender and p.status='active' and not p.owner_paused) into sender_is_provider;
 if not exists(select 1 from public.provider_profiles p where p.id=m.provider_id and p.status='active' and not p.owner_paused and p.account_id is not null and not exists(select 1 from public.talent_profiles t where t.account_id=p.account_id and t.application_status='REMOVED')) or (c.customer_id<>p_sender and not sender_is_provider) or exists(select 1 from public.talent_profiles t where t.account_id=p_sender and t.application_status='REMOVED') then raise exception 'Conversation unavailable' using errcode='42501';end if;
 if not exists(select 1 from public.chef_connection_requests r where r.id=m.request_id and r.customer_id=c.customer_id and r.status='open') or not exists(select 1 from public.chef_connection_purchases p where p.id=m.purchase_id and p.request_id=m.request_id and p.status='paid') then raise exception 'Connection is not active' using errcode='42501';end if;
 if exists(select 1 from public.account_messages where conversation_id=p_conversation and sender_id=p_sender and created_at>now()-interval '5 seconds') then raise exception 'Wait before sending again' using errcode='22023';end if;
 insert into public.account_messages(conversation_id,sender_id,body) values(p_conversation,p_sender,btrim(p_body)) returning id into mid;
 update public.account_conversations set updated_at=now() where id=p_conversation;
 return mid;
end $$;
revoke all on function public.send_marketplace_message(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.send_marketplace_message(uuid,uuid,text) to service_role;
