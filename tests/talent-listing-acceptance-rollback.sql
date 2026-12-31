-- Rollback-only privileged acceptance; never calls mail or payment APIs.
do $test$
declare a uuid:=gen_random_uuid(); other uuid:=gen_random_uuid(); t uuid; p uuid; again uuid; e text:='beta-listing-'||a||'@example.invalid'; city text:='Beta listing '||substr(a::text,1,10);
begin
 begin
 insert into auth.users(id,email,email_confirmed_at) values(a,e,now()),(other,'beta-listing-'||other||'@example.invalid',now());
 insert into public.talent_profiles(first_name,last_name,email,phone,primary_role,secondary_roles,talent_categories,city,state,zip,travel_radius,overnight_travel,years_experience,earliest_start,communications_consent,application_status)
 values('Beta','Fixture',e,'','Caterer',array['Food Truck Operator'],array['catering','food-trucks'],city,'NC','','','','','',true,'PROFILE INCOMPLETE') returning id into t;
 begin perform public.save_talent_listing(a,e,'publish','Beta fixture','Caterer',city,'NC','This is a rollback-only listing fixture.',array['catering']);raise exception 'Unlinked Passport published';exception when insufficient_privilege then null;end;
 update public.talent_profiles set account_id=a where id=t and account_id is null;
 begin perform public.save_talent_listing(other,e,'publish','Beta fixture','Caterer',city,'NC','This is a rollback-only listing fixture.',array['catering']);raise exception 'Unowned Passport published';exception when insufficient_privilege then null;end;
 p:=public.save_talent_listing(a,e,'save','Beta fixture','Caterer',city,'NC','This is a rollback-only listing fixture.',array['catering','food-truck']);
 if not exists(select 1 from public.provider_profiles where id=p and account_id=a and talent_profile_id=t and status='inactive') then raise exception 'Private draft failed';end if;
 again:=public.save_talent_listing(a,e,'publish','Beta fixture','Caterer',city,'NC','This is a rollback-only listing fixture.',array['catering','food-truck']);
 if again<>p or not exists(select 1 from public.provider_profiles where id=p and status='active' and services @> array['catering','food-truck']) then raise exception 'Publication or card continuity failed';end if;
 if (select application_status from public.talent_profiles where id=t)<>'PROFILE INCOMPLETE' then raise exception 'Listing unexpectedly altered Passport status';end if;
 perform public.save_talent_listing(a,e,'pause','','','','','',array[]::text[]);
 if not exists(select 1 from public.provider_profiles where id=p and status='inactive') then raise exception 'Pause failed';end if;
 again:=public.save_talent_listing(a,e,'publish','Beta fixture','Caterer',city,'NC','This is a rollback-only listing fixture.',array['catering','food-truck']);
 if again<>p then raise exception 'Republish changed identity';end if;
 update public.provider_profiles set owner_paused=true where id=p;
 begin perform public.save_talent_listing(a,e,'publish','Beta fixture','Caterer',city,'NC','This is a rollback-only listing fixture.',array['catering']);raise exception 'Owner hold bypassed';exception when insufficient_privilege then null;end;
 raise exception using errcode='P7777',message='Rollback successful listing fixtures';
 exception when sqlstate 'P7777' then null;
 end;
end $test$;
select 'PASS: unlinked and unowned Passport denied; short verified Passport draft, publish, multi-category listing, pause, republish, same card, owner hold; all fixtures rolled back' as outcome;
