-- Owner-selected active service markets, distinct from historical markets worked.
create function public.valid_provider_service_areas(p_areas jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare a jsonb; seen text[]:=array[]::text[]; k text; city text; state text;
begin
 if p_areas is null or jsonb_typeof(p_areas)<>'array' then return false;end if;
 if jsonb_array_length(p_areas)>25 then return false;end if;
 for a in select value from jsonb_array_elements(p_areas) loop
  if jsonb_typeof(a)<>'object' or a-'city'-'state'<>'{}'::jsonb or jsonb_typeof(a->'city') is distinct from 'string' or jsonb_typeof(a->'state') is distinct from 'string' then return false;end if;
  city:=a->>'city';state:=a->>'state';
  if length(city) not between 2 and 100 or city<>btrim(regexp_replace(city,'[[:space:]]+',' ','g')) or city !~ '^[[:alpha:]][[:alpha:] .''-]*$' or state not in ('ES','AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY') then return false;end if;
  k:=lower(city)||':'||state;
  if k=any(seen) then return false;end if;
  seen:=array_append(seen,k);
 end loop;
 return true;
end $$;
revoke all on function public.valid_provider_service_areas(jsonb) from public,anon,authenticated;
grant execute on function public.valid_provider_service_areas(jsonb) to service_role;
alter table public.provider_profiles add column service_areas jsonb not null default '[]'::jsonb check(public.valid_provider_service_areas(service_areas));
create function public.provider_serves_market(p_base_city text,p_base_state text,p_areas jsonb,p_city text,p_state text) returns boolean language sql immutable set search_path='' as $$
 select coalesce(p_city is not null and p_state is not null and (
 (upper(btrim(p_base_state))=upper(btrim(p_state)) and lower(btrim(regexp_replace(p_base_city,'[[:space:]]+',' ','g')))=lower(btrim(regexp_replace(p_city,'[[:space:]]+',' ','g'))))
 or exists(select 1 from jsonb_array_elements(coalesce(p_areas,'[]'::jsonb)) a where a->>'state'=upper(btrim(p_state)) and lower(a->>'city')=lower(btrim(regexp_replace(p_city,'[[:space:]]+',' ','g'))))
 ),false)
$$;
revoke all on function public.provider_serves_market(text,text,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.provider_serves_market(text,text,jsonb,text,text) to service_role;
create function public.save_provider_service_areas(p_account uuid,p_provider uuid,p_areas jsonb) returns uuid language plpgsql set search_path='' as $$
declare p public.provider_profiles%rowtype;
begin
 if p_account is null or p_provider is null or not public.valid_provider_service_areas(p_areas) then raise exception 'Invalid service areas' using errcode='22023';end if;
 select * into p from public.provider_profiles where id=p_provider and account_id=p_account for update;
 if not found or coalesce(p.owner_paused,false) or p.status='rejected' or exists(select 1 from public.talent_profiles t where t.account_id=p_account and t.application_status in ('REMOVED','REJECTED','REVIEWING','PAUSED','INACTIVE')) then raise exception 'Listing unavailable' using errcode='42501';end if;
 update public.provider_profiles set service_areas=p_areas,updated_at=now() where id=p.id;
 return p.id;
end $$;
revoke all on function public.save_provider_service_areas(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.save_provider_service_areas(uuid,uuid,jsonb) to service_role;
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
       AND p.account_id <> p_customer AND public.provider_serves_market(p.city,p.state,p.service_areas,req.service_city,req.service_state) AND (req.category=ANY(p.services) OR (req.category='private-chef' AND p.professional_type='chef'))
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
      AND p.account_id IS NOT NULL AND p.account_id<>p_customer AND public.provider_serves_market(p.city,p.state,p.service_areas,r.service_city,r.service_state)
      AND (r.category=ANY(p.services) OR (r.category='private-chef' AND p.professional_type='chef'))
      AND NOT EXISTS (SELECT 1 FROM public.talent_profiles t WHERE t.account_id=p.account_id AND t.application_status='REMOVED')
      AND NOT EXISTS (SELECT 1 FROM public.chef_connection_members m WHERE m.request_id=r.id AND m.provider_id=p.id)
    ORDER BY (p.id=r.preferred_provider_id) DESC NULLS LAST,p.display_name,p.id LIMIT 100
  ) a),'[]'::jsonb)
 FROM public.chef_connection_requests r WHERE r.customer_id=p_customer
 ORDER BY r.created_at DESC LIMIT 50
$function$
;
