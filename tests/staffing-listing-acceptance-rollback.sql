
-- Rollback-only acceptance of the existing event-staffing path with a real multi-role Passport structure.
do $test$
declare worker uuid:=gen_random_uuid(); customer uuid:=gen_random_uuid(); stranger uuid:=gen_random_uuid(); t uuid; p uuid; req uuid; wrong_req uuid; o record; e text:='staffing-fixture-'||worker||'@example.invalid'; city text:='Staffing QA '||substr(worker::text,1,12);
begin
 begin
 insert into auth.users(id,email,email_confirmed_at) values(worker,e,now()),(customer,'staffing-fixture-'||customer||'@example.invalid',now()),(stranger,'staffing-fixture-'||stranger||'@example.invalid',now());
 insert into public.talent_profiles(first_name,last_name,email,phone,primary_role,secondary_roles,talent_categories,city,state,zip,travel_radius,overnight_travel,years_experience,earliest_start,communications_consent,application_status,account_id,source,referral_source)
 values('Staffing','Fixture',e,'','Banquet Server',array['Bartender','Event Captain','Food Runner'],array['foh','catering-events'],city,'NC','','','','','',true,'PROFILE INCOMPLETE',worker,'marketplace-studio-join','staffing-north-carolina') returning id into t;
 p:=public.save_talent_listing(worker,e,'publish','Staffing QA','Banquet Server / Bartender',city,'NC','Rollback-only event staffing service test.',array['event-staffing']);
 if not exists(select 1 from public.provider_profiles where id=p and account_id=worker and talent_profile_id=t and status='active' and services=array['event-staffing']) then raise exception 'Staffing publication failed';end if;
 if not exists(select 1 from public.talent_profiles where id=t and secondary_roles@>array['Bartender','Event Captain','Food Runner'] and referral_source='staffing-north-carolina') then raise exception 'Roles or attribution not persisted';end if;
 insert into public.chef_connection_requests(customer_id,subject,details,category,service_city,service_state) values(customer,'Wedding event staffing','Two banquet servers and a bartender','event-staffing',city,'NC') returning id into req;
 select * into o from public.marketplace_connection_options(customer) where request_id=req;
 if jsonb_array_length(o.candidates)<>1 or not exists(select 1 from jsonb_array_elements(o.candidates) item where item->>'id'=p::text) then raise exception 'Staffing candidate not found';end if;
 insert into public.chef_connection_requests(customer_id,subject,details,category,service_city,service_state) values(customer,'Wrong market staffing','Event crew for another market','event-staffing',city,'GA') returning id into wrong_req;
 select * into o from public.marketplace_connection_options(customer) where request_id=wrong_req;
 if jsonb_array_length(o.candidates)<>0 then raise exception 'Wrong-market staffing candidate';end if;
 select * into o from public.allocate_chef_connection(customer,req,p);
 if o.result<>'purchase_required' then raise exception 'Connection payment bypassed';end if;
 if exists(select 1 from public.chef_connection_purchases where request_id=req) then raise exception 'Unexpected purchase';end if;
 raise exception using errcode='P7777',message='Rollback staffing fixtures';
 exception when sqlstate 'P7777' then null;
 end;
end $test$;
select 'PASS: multi-role Passport, campaign attribution, free staffing listing, matching customer request, wrong market excluded; no payment or fixture retained' as outcome;
