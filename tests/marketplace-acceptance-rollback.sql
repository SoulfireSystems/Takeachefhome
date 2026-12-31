-- Privileged database acceptance only. Run in a single SQL call against a test or authorized database.
-- All fixture records are rolled back in a PL/pgSQL subtransaction. No processor or email API calls.
do $test$
declare customer uuid:=gen_random_uuid(); stranger uuid:=gen_random_uuid(); accounts uuid[]:=array[]::uuid[]; providers uuid[]:=array[]::uuid[]; a uuid; p uuid; req uuid; buy public.chef_connection_purchases%rowtype; buy2 public.chef_connection_purchases%rowtype; outcome record; conv uuid; quote uuid; cat text; i int; test_city text:='Beta fixture '||substr(customer::text,1,12); bad_city text:='Beta elsewhere '||substr(customer::text,1,12); expected_count int;
begin
 begin
 insert into auth.users(id,email,email_confirmed_at) values(customer,'beta-fixture-'||customer||'@example.invalid',now()),(stranger,'beta-fixture-'||stranger||'@example.invalid',now());
 for i in 1..5 loop
 a:=gen_random_uuid(); p:=gen_random_uuid(); accounts:=array_append(accounts,a); providers:=array_append(providers,p);
 insert into auth.users(id,email,email_confirmed_at) values(a,'beta-fixture-'||a||'@example.invalid',now());
 insert into public.provider_profiles(id,display_name,professional_type,services,city,state,bio,contact_name,contact_email,status,card_number,account_id,owner_paused)
 values(p,'Beta fixture '||i,'caterer',array['private-chef','catering','meal-prep','food-truck','experience','class','event-staffing','culinary-business'],test_city,'NC','Rollback-only fixture','Beta fixture','beta-fixture-'||a||'@example.invalid','active',-1000000000000-(extract(epoch from clock_timestamp())*1000)::bigint-i,a,false);
 end loop;
 insert into public.chef_connection_requests(customer_id,subject,details,category,service_city,service_state) values(customer,'Beta location fixture','Rollback-only test','catering',test_city,'NC') returning id into req;
 select * into buy from public.reserve_marketplace_checkout(customer,req,'fixture-merchant','fixture-location');
 update public.chef_connection_purchases set square_order_id='fixture-order-'||buy.id where id=buy.id;
 update public.provider_profiles set city=bad_city where id=any(providers);
 if public.record_marketplace_payment(buy.id,'fixture-order-'||buy.id,'fixture-payment-'||buy.id,'paid',null)<>'review' then raise exception 'LOCATION_RECHECK_FAILED';end if;
 update public.provider_profiles set city=test_city where id=any(providers);
 foreach cat in array array['private-chef','catering','meal-prep','food-truck','experience','class','event-staffing','culinary-business'] loop
 insert into public.chef_connection_requests(customer_id,subject,details,category,service_city,service_state) values(customer,'Beta fixture request','Rollback-only acceptance test',cat,test_city,'NC') returning id into req;
 select * into outcome from public.marketplace_connection_options(customer) where request_id=req;
 if outcome.remaining<>0 or jsonb_array_length(outcome.candidates)<>5 then raise exception 'candidate match failed for %',cat;end if;
 select * into outcome from public.allocate_chef_connection(customer,req,providers[1]);
 if outcome.result<>'purchase_required' then raise exception 'Unpaid connection allowed';end if;
 select * into buy from public.reserve_marketplace_checkout(customer,req,'fixture-merchant','fixture-location');
 select * into buy2 from public.reserve_marketplace_checkout(customer,req,'fixture-merchant','fixture-location');
 if buy.id<>buy2.id or buy.amount_cents<>500 or buy.currency<>'USD' then raise exception 'Purchase reservation incorrect';end if;
 update public.chef_connection_purchases set square_order_id='fixture-order-'||buy.id where id=buy.id;
 if public.record_marketplace_payment(buy.id,'wrong-order','fixture-payment-'||buy.id,'paid',null)<>'mismatch' then raise exception 'wrong order accepted';end if;
 if public.record_marketplace_payment(buy.id,'fixture-order-'||buy.id,'fixture-payment-'||buy.id,'paid',null)<>'paid' then raise exception 'simulated evidence failed';end if;
 for i in 1..4 loop
 select * into outcome from public.allocate_chef_connection(customer,req,providers[i]);
 if outcome.result<>'connected' or outcome.remaining<>4-i then raise exception 'four-slot accounting failed';end if;
 if i=1 then conv:=outcome.conversation_id;end if;
 end loop;
 select * into outcome from public.allocate_chef_connection(customer,req,providers[1]);
 if outcome.result<>'already_connected' or outcome.conversation_id<>conv or outcome.remaining<>0 then raise exception 'Duplicate connection failed';end if;
 select * into outcome from public.allocate_chef_connection(customer,req,providers[5]);
 if outcome.result<>'purchase_required' then raise exception 'Fifth connection allowed without new purchase';end if;
 begin perform public.allocate_chef_connection(stranger,req,providers[5]);raise exception 'Unauthorized connection';exception when insufficient_privilege then null;end;
 perform public.send_marketplace_message(accounts[1],conv,'Fixture provider reply');
 perform public.send_marketplace_message(customer,conv,'Fixture customer reply');
 quote:=public.marketplace_quote_action(accounts[1],conv,'send',120000,'Fixture catering terms and scope',null);
 begin perform public.marketplace_quote_action(stranger,conv,'accept',null,null,quote);raise exception 'Unauthorized quote accepted';exception when insufficient_privilege then null;end;
 begin perform public.send_marketplace_message(stranger,conv,'Fixture unauthorized');raise exception 'Unauthorized message';exception when insufficient_privilege then null;end;
 perform public.marketplace_quote_action(customer,conv,'accept',null,null,quote);
 if not exists(select 1 from public.marketplace_quotes where id=quote and status='accepted') then raise exception 'Quote persistence failed';end if;
 if not exists(select 1 from public.marketplace_notifications where request_id=req and recipient_id=accounts[1] and kind='new_request') or not exists(select 1 from public.marketplace_notifications where request_id=req and recipient_id=customer and kind='quote_received') or not exists(select 1 from public.marketplace_notifications where request_id=req and recipient_id=accounts[1] and kind='quote_accepted') then raise exception 'Notification queue failed';end if;
 select * into buy2 from public.reserve_marketplace_checkout(customer,req,'fixture-merchant','fixture-location');
 if buy2.id=buy.id or buy2.amount_cents<>500 then raise exception 'Second purchase failed';end if;
 update public.chef_connection_purchases set square_order_id='fixture-order-'||buy2.id where id=buy2.id;
 if public.record_marketplace_payment(buy2.id,'fixture-order-'||buy2.id,'fixture-payment-'||buy2.id,'paid',null)<>'paid' then raise exception 'Second simulated evidence failed';end if;
 select * into outcome from public.allocate_chef_connection(customer,req,providers[5]);
 if outcome.result<>'connected' or outcome.remaining<>3 then raise exception 'Fifth connection after repurchase failed';end if;
 if public.record_marketplace_payment(buy2.id,'fixture-order-'||buy2.id,'fixture-payment-'||buy2.id,'refunded','fixture')<>'refunded' then raise exception 'Refund reconciliation failed';end if;
 begin perform public.send_marketplace_message(accounts[5],outcome.conversation_id,'Fixture refunded');raise exception 'Refunded connection still active';exception when insufficient_privilege then null;end;
 perform public.close_marketplace_request(customer,req,'completed');
 if not exists(select 1 from public.chef_connection_requests where id=req and status='closed' and close_reason='completed') then raise exception 'Completion failed';end if;
 end loop;
 raise exception using errcode='P7777',message='Rollback successful acceptance fixtures';
 exception when sqlstate 'P7777' then null;
 end;
end $test$;
select 'PASS: eight categories, location recheck, 4/5 connection limit, repeat purchase, duplicate checkout and connection, refund revocation, quotes, messages, notification rows, customer ownership, completion; fixtures rolled back' as outcome;
