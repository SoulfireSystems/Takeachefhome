
-- Add native Jobs & Shifts and Prep Your Shift events to the existing private outbox.
alter table public.marketplace_notifications alter column request_id drop not null;
alter table public.marketplace_notifications add column opportunity_id uuid references public.talent_opportunities(id), add column prep_order_id uuid references public.prep_exchange_orders(id);
alter table public.marketplace_notifications drop constraint marketplace_notifications_kind_check, drop constraint marketplace_notifications_view_lane_check;
alter table public.marketplace_notifications add constraint marketplace_notifications_source_check check (
 (request_id is not null and opportunity_id is null and prep_order_id is null and view_lane in ('requests','inbox') and kind in ('request_saved','new_request','new_message','quote_received','quote_accepted','quote_declined','request_completed','request_closed','payment_verified','payment_refunded'))
 or (request_id is null and conversation_id is null and opportunity_id is not null and prep_order_id is null and ((view_lane='employer' and kind in ('job_application','job_withdrawn','job_published')) or (view_lane='jobs' and kind in ('job_shortlisted','job_declined','job_selected','job_closed'))))
 or (request_id is null and conversation_id is null and opportunity_id is null and prep_order_id is not null and ((view_lane='prep_orders' and kind in ('prep_saved','prep_quote','prep_started','prep_ready')) or (view_lane='prep_desk' and kind in ('prep_request','prep_accepted','prep_declined','prep_completed','prep_cancelled'))))
);
create index marketplace_notifications_opportunity_idx on public.marketplace_notifications(opportunity_id) where opportunity_id is not null;
create index marketplace_notifications_prep_idx on public.marketplace_notifications(prep_order_id) where prep_order_id is not null;
create function public.enqueue_exchange_activity(p_recipient uuid,p_opportunity uuid,p_order uuid,p_kind text,p_lane text,p_key text) returns void
language plpgsql set search_path='' as $$
begin
 if p_recipient is null or exists(select 1 from public.talent_profiles where account_id=p_recipient and application_status in ('REMOVED','REVIEWING','PAUSED','REJECTED','INACTIVE')) then return; end if;
 insert into public.marketplace_notifications(recipient_id,opportunity_id,prep_order_id,kind,view_lane,event_key)
 values(p_recipient,p_opportunity,p_order,p_kind,p_lane,p_key) on conflict(event_key) do nothing;
end $$;
revoke all on function public.enqueue_exchange_activity(uuid,uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.enqueue_exchange_activity(uuid,uuid,uuid,text,text,text) to service_role;
create function public.exchange_activity_event() returns trigger language plpgsql set search_path='' as $$
declare o public.talent_opportunities%rowtype; p public.prep_exchange_orders%rowtype; recipient uuid; k text; stamp text;
begin
 if TG_TABLE_NAME='talent_board_interests' then
  if TG_OP='UPDATE' and new.status=old.status then return new; end if;
  select * into o from public.talent_opportunities where id=new.opportunity_id and marketplace_lane='general' and employer_account_id is not null;
  if not found then return new; end if;
  if new.status='interested' or (new.status='withdrawn' and TG_OP='UPDATE' and old.status in ('interested','reviewed','shortlisted')) then
   k:=case when new.status='interested' then 'job_application' else 'job_withdrawn' end;
   perform public.enqueue_exchange_activity(o.employer_account_id,o.id,null,k,'employer','job:'||new.id||':'||new.status||':'||extract(epoch from new.updated_at));
  elsif new.status in ('shortlisted','declined','selected') then
   select account_id into recipient from public.talent_profiles where id=new.talent_profile_id;
   perform public.enqueue_exchange_activity(recipient,o.id,null,'job_'||new.status,'jobs','job:'||new.id||':'||new.status);
  end if;
 elsif TG_TABLE_NAME='talent_opportunities' then
  if new.marketplace_lane<>'general' or new.employer_account_id is null then return new; end if;
  if new.status='open' and new.talent_board_approved and (old.status<>'open' or not old.talent_board_approved) then
   perform public.enqueue_exchange_activity(new.employer_account_id,new.id,null,'job_published','employer','job:published:'||new.id);
  elsif new.status in ('closed','cancelled','expired') and new.status<>old.status then
   for recipient in select distinct t.account_id from public.talent_board_interests i join public.talent_profiles t on t.id=i.talent_profile_id where i.opportunity_id=new.id and i.status in ('interested','reviewed','shortlisted','selected') loop
    perform public.enqueue_exchange_activity(recipient,new.id,null,'job_closed','jobs','job:closed:'||new.id||':'||recipient);
   end loop;
  end if;
 elsif TG_TABLE_NAME='prep_exchange_orders' then
  if TG_OP='INSERT' then
   perform public.enqueue_exchange_activity(new.buyer_id,null,new.id,'prep_saved','prep_orders','prep:saved:'||new.id);
   select owner_id into recipient from public.prep_exchange_partners where id=new.requested_partner and status='published';
   perform public.enqueue_exchange_activity(recipient,null,new.id,'prep_request','prep_desk','prep:request:'||new.id);
  elsif new.status<>old.status then
   if new.status in ('in_progress','ready') then
    k:=case when new.status='ready' then 'prep_ready' else 'prep_started' end;
    perform public.enqueue_exchange_activity(new.buyer_id,null,new.id,k,'prep_orders','prep:'||new.status||':'||new.id);
   elsif new.status in ('completed','cancelled') then
    select owner_id into recipient from public.prep_exchange_partners where id=coalesce(new.selected_partner,new.requested_partner);
    k:=case when new.status='completed' then 'prep_completed' else 'prep_cancelled' end;
    perform public.enqueue_exchange_activity(recipient,null,new.id,k,'prep_desk','prep:'||new.status||':'||new.id);
   end if;
  end if;
 elsif TG_TABLE_NAME='prep_exchange_quotes' then
  select * into p from public.prep_exchange_orders where id=new.order_id;
  if new.status='quoted' then
   if TG_OP='UPDATE' and (new.amount_cents,new.scope,new.ready_at,new.payment_terms) is not distinct from (old.amount_cents,old.scope,old.ready_at,old.payment_terms) then return new; end if;
   stamp:=md5(concat_ws('|',new.amount_cents,new.scope,new.ready_at,new.payment_terms));
   perform public.enqueue_exchange_activity(p.buyer_id,null,p.id,'prep_quote','prep_orders','prep:quote:'||new.id||':'||stamp);
  elsif TG_OP='UPDATE' and new.status<>old.status and new.status in ('accepted','declined') then
   select owner_id into recipient from public.prep_exchange_partners where id=new.partner_id;
   perform public.enqueue_exchange_activity(recipient,null,p.id,'prep_'||new.status,'prep_desk','prep:'||new.status||':'||new.id);
  end if;
 end if;
 return new;
end $$;
revoke all on function public.exchange_activity_event() from public,anon,authenticated;
grant execute on function public.exchange_activity_event() to service_role;
create trigger exchange_job_interest_notice after insert or update of status on public.talent_board_interests for each row execute function public.exchange_activity_event();
create trigger exchange_job_status_notice after update of status,talent_board_approved on public.talent_opportunities for each row execute function public.exchange_activity_event();
create trigger exchange_prep_order_notice after insert or update of status on public.prep_exchange_orders for each row execute function public.exchange_activity_event();
create trigger exchange_prep_quote_notice after insert or update on public.prep_exchange_quotes for each row execute function public.exchange_activity_event();
