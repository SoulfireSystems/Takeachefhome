-- Private notifications and durable delivery outbox, no changes to fees or account ownership.
create table public.marketplace_notifications (
 id uuid primary key default gen_random_uuid(),
 recipient_id uuid not null references auth.users(id) on delete cascade,
 request_id uuid not null references public.chef_connection_requests(id),
 conversation_id uuid references public.account_conversations(id),
 kind text not null check(kind in ('request_saved','new_request','new_message','quote_received','quote_accepted','quote_declined','request_completed','request_closed','payment_verified','payment_refunded')),
 view_lane text not null check(view_lane in ('requests','inbox')),
 event_key text not null unique,
 created_at timestamptz not null default now(),
 read_at timestamptz,
 email_status text not null default 'pending' check(email_status in ('pending','sending','sent','failed','suppressed')),
 attempts integer not null default 0,
 first_attempt_at timestamptz,
 next_attempt_at timestamptz not null default now(),
 lease_token uuid,
 lease_until timestamptz,
 sent_at timestamptz,
 provider_message_id text
);
alter table public.marketplace_notifications enable row level security;
revoke all on public.marketplace_notifications from public,anon,authenticated;
grant select,insert,update on public.marketplace_notifications to service_role;
create index marketplace_notifications_recipient_idx on public.marketplace_notifications(recipient_id,created_at desc);
create index marketplace_notifications_queue_idx on public.marketplace_notifications(next_attempt_at) where email_status in ('pending','sending');
create function public.enqueue_marketplace_notification(p_recipient uuid,p_request uuid,p_conversation uuid,p_kind text,p_lane text,p_key text)
returns void language plpgsql set search_path='' as $$
begin
 if p_recipient is null or exists(select 1 from public.talent_profiles where account_id=p_recipient and application_status='REMOVED') then return;end if;
 insert into public.marketplace_notifications(recipient_id,request_id,conversation_id,kind,view_lane,event_key,email_status)
 values(p_recipient,p_request,p_conversation,p_kind,p_lane,p_key,
 case when p_kind='new_message' and exists(select 1 from public.marketplace_notifications n where n.recipient_id=p_recipient and n.conversation_id=p_conversation and n.kind='new_message' and n.created_at>now()-interval '5 minutes' and n.email_status<>'suppressed') then 'suppressed' else 'pending' end)
 on conflict(event_key) do nothing;
end $$;
revoke all on function public.enqueue_marketplace_notification(uuid,uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.enqueue_marketplace_notification(uuid,uuid,uuid,text,text,text) to service_role;
create function public.marketplace_notification_event() returns trigger language plpgsql set search_path='' as $$
declare m record; r record; c record; recipient uuid; event_kind text; 
begin
 if TG_TABLE_NAME='chef_connection_requests' then
  if TG_OP='INSERT' then
   perform public.enqueue_marketplace_notification(new.customer_id,new.id,null,'request_saved','requests','saved:'||new.id);
  elsif old.status<>'closed' and new.status='closed' then
   event_kind:=case when new.close_reason='completed' then 'request_completed' else 'request_closed' end;
   for m in select cm.conversation_id,p.account_id from public.chef_connection_members cm join public.provider_profiles p on p.id=cm.provider_id join public.account_conversations ac on ac.id=cm.conversation_id where cm.request_id=new.id and not coalesce(ac.customer_blocked,false) and not coalesce(ac.provider_blocked,false) loop
    perform public.enqueue_marketplace_notification(m.account_id,new.id,m.conversation_id,event_kind,'inbox',event_kind||':'||new.id||':'||m.conversation_id);
   end loop;
  end if;
 elsif TG_TABLE_NAME='chef_connection_members' then
  select account_id into recipient from public.provider_profiles where id=new.provider_id;
  perform public.enqueue_marketplace_notification(recipient,new.request_id,new.conversation_id,'new_request','inbox','connection:'||new.id);
 elsif TG_TABLE_NAME='marketplace_quotes' then
  select cm.request_id,p.account_id,ac.customer_id into m from public.chef_connection_members cm join public.provider_profiles p on p.id=cm.provider_id join public.account_conversations ac on ac.id=cm.conversation_id where cm.conversation_id=new.conversation_id;
  if TG_OP='INSERT' then
   perform public.enqueue_marketplace_notification(m.customer_id,m.request_id,new.conversation_id,'quote_received','requests','quote:'||new.id);
  elsif old.status='pending' and new.status in ('accepted','declined') then
   event_kind:='quote_'||new.status;
   perform public.enqueue_marketplace_notification(m.account_id,m.request_id,new.conversation_id,event_kind,'inbox',event_kind||':'||new.id);
  end if;
 elsif TG_TABLE_NAME='chef_connection_purchases' then
  if old.status is distinct from new.status and new.status in ('paid','refunded') and new.square_merchant_id is not null then
   select customer_id into recipient from public.chef_connection_requests where id=new.request_id;
   event_kind:=case when new.status='paid' then 'payment_verified' else 'payment_refunded' end;
   perform public.enqueue_marketplace_notification(recipient,new.request_id,null,event_kind,'requests',event_kind||':'||new.id);
  end if;
 end if;
 return new;
end $$;
revoke all on function public.marketplace_notification_event() from public,anon,authenticated;
grant execute on function public.marketplace_notification_event() to service_role;
create trigger marketplace_notify_request after insert or update of status on public.chef_connection_requests for each row execute function public.marketplace_notification_event();
create trigger marketplace_notify_connection after insert on public.chef_connection_members for each row execute function public.marketplace_notification_event();
create trigger marketplace_notify_quote after insert or update of status on public.marketplace_quotes for each row execute function public.marketplace_notification_event();
create trigger marketplace_notify_payment after update of status on public.chef_connection_purchases for each row execute function public.marketplace_notification_event();
CREATE OR REPLACE FUNCTION public.send_marketplace_message(p_sender uuid, p_conversation uuid, p_body text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
 perform public.enqueue_marketplace_notification(case when sender_is_provider then c.customer_id else (select account_id from public.provider_profiles where id=m.provider_id) end,m.request_id,p_conversation,'new_message',case when sender_is_provider then 'requests' else 'inbox' end,'message:'||mid);
 return mid;
end $function$

;
create function public.claim_marketplace_notifications(p_limit integer default 5)
returns table(id uuid,recipient_id uuid,kind text,view_lane text,lease_token uuid) language plpgsql set search_path='' as $$
begin
 -- Serialize allocation of a small, bounded delivery batch. Never hold the lock during network calls.
 perform pg_advisory_xact_lock(472711);
 update public.marketplace_notifications n set email_status='failed',lease_token=null,lease_until=null where n.email_status in ('pending','sending') and (n.created_at<now()-interval '7 days' or (n.first_attempt_at is not null and n.first_attempt_at<now()-interval '23 hours') or (n.attempts>=3 and coalesce(n.lease_until,now())<=now()));
 update public.marketplace_notifications n set email_status='suppressed',lease_token=null,lease_until=null where (n.email_status='pending' or (n.email_status='sending' and n.lease_until<=now())) and (exists(select 1 from public.talent_profiles t where t.account_id=n.recipient_id and t.application_status='REMOVED') or exists(select 1 from public.account_conversations ac where ac.id=n.conversation_id and (ac.customer_blocked or ac.provider_blocked)));
 return query with picked as (
  select n.id from public.marketplace_notifications n where ((n.email_status='pending' and n.next_attempt_at<=now()) or (n.email_status='sending' and n.lease_until<=now())) and n.attempts<3
  and (select count(*) from public.marketplace_notifications x where x.first_attempt_at>=date_trunc('day',now()))<80
  order by n.created_at limit greatest(1,least(coalesce(p_limit,5),20)) for update skip locked
 ), claimed as (
  update public.marketplace_notifications n set email_status='sending',attempts=n.attempts+1,first_attempt_at=coalesce(n.first_attempt_at,now()),lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes' from picked where n.id=picked.id returning n.id,n.recipient_id,n.kind,n.view_lane,n.lease_token
 ) select cl.id,cl.recipient_id,cl.kind,cl.view_lane,cl.lease_token from claimed cl;
end $$;
revoke all on function public.claim_marketplace_notifications(integer) from public,anon,authenticated;
grant execute on function public.claim_marketplace_notifications(integer) to service_role;
