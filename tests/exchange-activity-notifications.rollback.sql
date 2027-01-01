-- Execute only within a transaction; no external mail or payments.
begin;

do $$
declare employer uuid:=gen_random_uuid(); worker uuid:=gen_random_uuid(); buyer uuid:=gen_random_uuid(); partner_owner uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid(); profile_id uuid; opening uuid; interest uuid; partner uuid; ord uuid; q uuid; n int;
begin
 insert into auth.users(id,email,email_confirmed_at) select x,x||'@example.invalid',now() from unnest(array[employer,worker,buyer,partner_owner,outsider]) x;
 insert into public.talent_profiles(account_id,first_name,last_name,email,phone,primary_role,city,state,zip,travel_radius,overnight_travel,years_experience,earliest_start,application_status)
 values(worker,'Beta','Fixture',worker||'@example.invalid','','Prep cook','Raleigh','NC','','','','','','ACTIVE') returning id into profile_id;
 insert into public.talent_opportunities(employer_account_id,opportunity_type,role,company_name,city,description,contact_name,contact_email,expires_at,status,talent_board_approved)
 values(employer,'job','Prep cook','Fixture','Raleigh','Test only','Test',employer||'@example.invalid',now()+interval '7 days','pending_review',false) returning id into opening;
 update public.talent_opportunities set status='open',talent_board_approved=true where id=opening;
 perform public.worker_opening_action(worker,opening,'save','');
 if exists(select 1 from public.marketplace_notifications where opportunity_id=opening and kind='job_application') then raise exception 'Save unexpectedly notified'; end if;
 perform public.worker_opening_action(worker,opening,'interest','test');
 select id into interest from public.talent_board_interests where opportunity_id=opening and talent_profile_id=profile_id;
 perform public.employer_opening_action(employer,opening,'shortlisted',interest);
 perform public.employer_opening_action(employer,opening,'selected',interest);
 perform public.employer_opening_action(employer,opening,'selected',interest);
 perform public.employer_opening_action(employer,opening,'close',null);
 select count(*) into n from public.marketplace_notifications where opportunity_id=opening;
 if n<>5 or not exists(select 1 from public.marketplace_notifications where opportunity_id=opening and recipient_id=employer and kind='job_application') or not exists(select 1 from public.marketplace_notifications where opportunity_id=opening and recipient_id=worker and kind='job_selected') then raise exception 'Job event/recipient mismatch count %',n; end if;
 insert into public.prep_exchange_partners(owner_id,status,name,city,state,capabilities,methods,facility,capacity,turnaround,allergen_policy)
 values(partner_owner,'published','Fixture','Raleigh','NC',array['Produce'],array['Drop-off + pickup'],'Fixture','Fixture','Fixture','Fixture') returning id into partner;
 ord:=public.prep_exchange_action(buyer,'request',null,null,jsonb_build_object('items',jsonb_build_array(jsonb_build_object('ingredient','Carrot','spec','Dice','unit','lb','quantity',1)),'ready_at',now()+interval '3 days','title','Fixture prep','city','Raleigh','state','NC','method','Drop-off + pickup','ownership','Customer supplies ingredients','allergens','None','zone','America/New_York','consent',true,'partner',partner));
 q:=public.prep_exchange_action(partner_owner,'quote',ord,null,jsonb_build_object('amount_cents',1000,'scope','Fixture','ready_at',now()+interval '2 days','payment_terms','No real payment'));
 perform public.prep_exchange_action(partner_owner,'quote',ord,null,jsonb_build_object('amount_cents',1100,'scope','Fixture revision','ready_at',now()+interval '2 days','payment_terms','No real payment'));
 perform public.prep_exchange_action(partner_owner,'quote',ord,null,jsonb_build_object('amount_cents',1100,'scope','Fixture revision','ready_at',now()+interval '2 days','payment_terms','No real payment'));
 perform public.prep_exchange_action(buyer,'accept',ord,q,'{}');
 perform public.prep_exchange_action(partner_owner,'start',ord,null,'{}');
 perform public.prep_exchange_action(partner_owner,'ready',ord,null,'{}');
 perform public.prep_exchange_action(buyer,'complete',ord,null,'{}');
 select count(*) into n from public.marketplace_notifications where prep_order_id=ord;
 if n<>8 or not exists(select 1 from public.marketplace_notifications where prep_order_id=ord and recipient_id=buyer and kind='prep_ready') or not exists(select 1 from public.marketplace_notifications where prep_order_id=ord and recipient_id=partner_owner and kind='prep_accepted') then raise exception 'Prep event/recipient mismatch count %',n; end if;
 if exists(select 1 from public.marketplace_notifications where (opportunity_id=opening or prep_order_id=ord) and (recipient_id=outsider or email_status<>'pending')) then raise exception 'Outsider or delivery leakage'; end if;
 if has_function_privilege('anon','public.enqueue_exchange_activity(uuid,uuid,uuid,text,text,text)','execute') or has_function_privilege('authenticated','public.enqueue_exchange_activity(uuid,uuid,uuid,text,text,text)','execute') or has_table_privilege('authenticated','public.marketplace_notifications','select') then raise exception 'Private outbox exposed'; end if;
end $$;
select 'PASS: five job and eight prep events; private recipients; duplicate no-op; no delivery' as result;

rollback;
