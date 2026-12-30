-- Structured marketplace quotes; existing request/connection/payment records remain intact.
create table public.marketplace_quotes (
 id uuid primary key default gen_random_uuid(),
 conversation_id uuid not null references public.chef_connection_members(conversation_id),
 amount_cents integer not null check(amount_cents between 1 and 999999999),
 currency text not null default 'USD' check(currency='USD'),
 terms text not null check(length(btrim(terms)) between 10 and 2500),
 status text not null default 'pending' check(status in ('pending','accepted','declined','closed')),
 created_at timestamptz not null default now(),
 decided_at timestamptz
);
alter table public.marketplace_quotes enable row level security;
revoke all on public.marketplace_quotes from public,anon,authenticated;
grant select,insert,update on public.marketplace_quotes to service_role;
create index marketplace_quotes_conversation_idx on public.marketplace_quotes(conversation_id,created_at desc);
create unique index marketplace_quotes_one_current on public.marketplace_quotes(conversation_id) where status in ('pending','accepted');
alter table public.chef_connection_requests add column close_reason text check(close_reason in ('completed','cancelled')), add column closed_at timestamptz;
create function public.marketplace_quote_action(p_actor uuid,p_conversation uuid,p_action text,p_amount integer default null,p_terms text default null,p_quote uuid default null)
returns uuid language plpgsql set search_path='' as $$
declare m public.chef_connection_members%rowtype; r public.chef_connection_requests%rowtype; c public.account_conversations%rowtype; q public.marketplace_quotes%rowtype; provider_account uuid; msg text;
begin
 if p_actor is null or p_action is null or p_action not in ('send','accept','decline') then raise exception 'Invalid action' using errcode='22023';end if;
 select * into m from public.chef_connection_members where conversation_id=p_conversation;
 if not found then raise exception 'Conversation unavailable' using errcode='42501';end if;
 select * into r from public.chef_connection_requests where id=m.request_id for update;
 if not found or r.status<>'open' then raise exception 'Request unavailable' using errcode='42501';end if;
 select * into c from public.account_conversations where id=p_conversation for update;
 if not found or c.customer_id is distinct from r.customer_id or c.provider_id is distinct from m.provider_id or coalesce(c.customer_blocked,false) or coalesce(c.provider_blocked,false) then raise exception 'Conversation unavailable' using errcode='42501';end if;
 select account_id into provider_account from public.provider_profiles where id=m.provider_id and status='active' and not coalesce(owner_paused,false) and account_id is not null for share;
 if not found or exists(select 1 from public.talent_profiles t where t.account_id in (provider_account,p_actor) and t.application_status='REMOVED') then raise exception 'Professional unavailable' using errcode='42501';end if;
 perform 1 from public.chef_connection_purchases where id=m.purchase_id and request_id=r.id and status='paid' for share;
 if not found then raise exception 'Connection is inactive' using errcode='42501';end if;
 if p_action='send' then
   if p_actor is distinct from provider_account then raise exception 'Provider only' using errcode='42501';end if;
   if p_amount is null or p_amount not between 1 and 999999999 or p_terms is null or length(btrim(p_terms)) not between 10 and 2500 then raise exception 'Invalid quote' using errcode='22023';end if;
   if exists(select 1 from public.marketplace_quotes where conversation_id=p_conversation and status in ('pending','accepted')) then raise exception 'An active quote already exists' using errcode='22023';end if;
   if exists(select 1 from public.marketplace_quotes where conversation_id=p_conversation and created_at>now()-interval '15 seconds') then raise exception 'Please wait before quoting again' using errcode='22023';end if;
   insert into public.marketplace_quotes(conversation_id,amount_cents,terms) values(p_conversation,p_amount,btrim(p_terms)) returning * into q;
   msg:='QUOTE — USD '||to_char(p_amount::numeric/100,'FM9999990.00')||chr(10)||btrim(p_terms);
 else
   if p_actor is distinct from r.customer_id then raise exception 'Customer only' using errcode='42501';end if;
   select * into q from public.marketplace_quotes where id=p_quote and conversation_id=p_conversation for update;
   if not found then raise exception 'Quote unavailable' using errcode='42501';end if;
   if q.status=(case when p_action='accept' then 'accepted' else 'declined' end) then return q.id;end if;
   if q.status<>'pending' then raise exception 'Quote already decided' using errcode='22023';end if;
   update public.marketplace_quotes set status=case when p_action='accept' then 'accepted' else 'declined' end,decided_at=now() where id=q.id returning * into q;
   msg:=case when p_action='accept' then 'Quote accepted — confirm final arrangements with the professional. No service payment was processed.' else 'Quote declined.' end;
 end if;
 insert into public.account_messages(conversation_id,sender_id,body) values(p_conversation,p_actor,msg);
 update public.account_conversations set updated_at=now() where id=p_conversation;
 return q.id;
end $$;
revoke all on function public.marketplace_quote_action(uuid,uuid,text,integer,text,uuid) from public,anon,authenticated;
grant execute on function public.marketplace_quote_action(uuid,uuid,text,integer,text,uuid) to service_role;
create function public.close_marketplace_request(p_customer uuid,p_request uuid,p_reason text)
returns uuid language plpgsql set search_path='' as $$
declare r public.chef_connection_requests%rowtype;
begin
 if p_customer is null or p_reason is null or p_reason not in ('completed','cancelled') then raise exception 'Invalid closure' using errcode='22023';end if;
 select * into r from public.chef_connection_requests where id=p_request and customer_id=p_customer for update;
 if not found then raise exception 'Request unavailable' using errcode='42501';end if;
 if r.status='closed' then return r.id;end if;
 if exists(select 1 from public.chef_connection_purchases where request_id=r.id and status in ('pending','review')) then raise exception 'Resolve pending payment first' using errcode='22023';end if;
 if p_reason='completed' and not exists(select 1 from public.marketplace_quotes q join public.chef_connection_members m on m.conversation_id=q.conversation_id where m.request_id=r.id and q.status='accepted') then raise exception 'Accept a quote before marking completed' using errcode='22023';end if;
 update public.marketplace_quotes q set status='closed',decided_at=now() where q.status='pending' and exists(select 1 from public.chef_connection_members m where m.conversation_id=q.conversation_id and m.request_id=r.id);
 update public.chef_connection_requests set status='closed',close_reason=p_reason,closed_at=now() where id=r.id;
 return r.id;
end $$;
revoke all on function public.close_marketplace_request(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.close_marketplace_request(uuid,uuid,text) to service_role;
