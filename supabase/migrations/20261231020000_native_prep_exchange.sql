-- Native outsourced Prep Your Shift, distinct from staffing. Legacy D1 tables were empty at acceptance.
create table public.prep_exchange_partners (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null unique references auth.users(id),
 status text not null default 'pending_review' check(status in ('pending_review','published','paused','rejected')),
 name text not null, city text not null, state text not null check(state ~ '^[A-Z]{2}$'),
 capabilities text[] not null, methods text[] not null, facility text not null, capacity text not null, turnaround text not null,
 allergen_policy text not null, packaging text not null default '', bio text not null default '', credentials text not null default '',
 updated_at timestamptz not null default now()
);
create table public.prep_exchange_orders (
 id uuid primary key default gen_random_uuid(), buyer_id uuid not null references auth.users(id),
 requested_partner uuid references public.prep_exchange_partners(id), selected_partner uuid references public.prep_exchange_partners(id),
 title text not null, city text not null, state text not null check(state ~ '^[A-Z]{2}$'),
 method text not null check(method in ('Drop-off + pickup','Delivery offered','On-site prep')),
 ownership text not null check(ownership in ('Customer supplies ingredients','Prep Partner sources ingredients','Mixed — confirm in quote')),
 allergens text not null, ready_at timestamptz not null, zone text not null,
 packaging text not null default '', notes text not null default '', items jsonb not null check(jsonb_typeof(items)='array' and jsonb_array_length(items) between 1 and 30),
 status text not null default 'requested' check(status in ('requested','accepted','in_progress','ready','completed','cancelled')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.prep_exchange_quotes (
 id uuid primary key default gen_random_uuid(), order_id uuid not null references public.prep_exchange_orders(id), partner_id uuid not null references public.prep_exchange_partners(id),
 amount_cents bigint not null check(amount_cents between 1 and 100000000), scope text not null, ready_at timestamptz not null, payment_terms text not null,
 status text not null default 'quoted' check(status in ('quoted','accepted','declined')), created_at timestamptz not null default now(),
 unique(order_id,partner_id)
);
create table public.prep_exchange_specs (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id), name text not null, data jsonb not null,
 created_at timestamptz not null default now()
);
alter table public.prep_exchange_partners enable row level security;
alter table public.prep_exchange_orders enable row level security;
alter table public.prep_exchange_quotes enable row level security;
alter table public.prep_exchange_specs enable row level security;
revoke all on public.prep_exchange_partners,public.prep_exchange_orders,public.prep_exchange_quotes,public.prep_exchange_specs from public,anon,authenticated;
grant select,insert,update,delete on public.prep_exchange_partners,public.prep_exchange_orders,public.prep_exchange_quotes,public.prep_exchange_specs to service_role;
create index prep_exchange_market_idx on public.prep_exchange_orders(lower(city),state,status,ready_at);
create index prep_exchange_buyer_idx on public.prep_exchange_orders(buyer_id,created_at desc);
create index prep_exchange_quote_partner_idx on public.prep_exchange_quotes(partner_id,order_id);
create function public.prep_exchange_action(p_actor uuid,p_action text,p_order uuid,p_quote uuid,p_data jsonb)
returns uuid language plpgsql set search_path='' as $$
declare o public.prep_exchange_orders%rowtype; q public.prep_exchange_quotes%rowtype; p public.prep_exchange_partners%rowtype; target public.prep_exchange_partners%rowtype; item jsonb; rid uuid; due timestamptz; amount bigint;
begin
 if p_actor is null or exists(select 1 from public.talent_profiles where account_id=p_actor and application_status in ('REMOVED','REVIEWING','PAUSED','REJECTED','INACTIVE')) then raise exception 'Account unavailable' using errcode='42501';end if;
 select * into p from public.prep_exchange_partners where owner_id=p_actor;
 if p_action='request' then
   if jsonb_typeof(p_data->'items') is distinct from 'array' or jsonb_array_length(p_data->'items') not between 1 and 30 then raise exception 'Add valid prep lines' using errcode='22023';end if;
   for item in select value from jsonb_array_elements(p_data->'items') loop
    if coalesce(length(trim(item->>'ingredient')),0) not between 1 and 120 or coalesce(length(trim(item->>'spec')),0) not between 1 and 1600 or coalesce(length(trim(item->>'unit')),0) not between 1 and 40 or coalesce((item->>'quantity')::numeric,0) not between 0.001 and 1000000 then raise exception 'Invalid prep line' using errcode='22023';end if;
   end loop;
   due:=(p_data->>'ready_at')::timestamptz;
   if due is null or due<=now() or coalesce(length(trim(p_data->>'title')),0) not between 1 and 120 or coalesce(length(trim(p_data->>'city')),0) not between 1 and 100 or coalesce(length(trim(p_data->>'allergens')),0) not between 1 and 1600 or p_data->>'consent' is distinct from 'true' then raise exception 'Complete specs, future deadline and consent' using errcode='22023';end if;
   if nullif(p_data->>'partner','') is not null then
    select * into target from public.prep_exchange_partners where id=(p_data->>'partner')::uuid and status='published' and owner_id<>p_actor and not exists(select 1 from public.talent_profiles t where t.account_id=prep_exchange_partners.owner_id and t.application_status in ('REMOVED','REVIEWING','PAUSED','REJECTED','INACTIVE')) and lower(city)=lower(p_data->>'city') and state=p_data->>'state' and p_data->>'method'=any(methods);
    if not found then raise exception 'Selected partner unavailable in this market' using errcode='22023';end if;
   end if;
   insert into public.prep_exchange_orders(buyer_id,requested_partner,title,city,state,method,ownership,allergens,ready_at,zone,packaging,notes,items)
   values(p_actor,target.id,p_data->>'title',p_data->>'city',p_data->>'state',p_data->>'method',p_data->>'ownership',p_data->>'allergens',due,p_data->>'zone',coalesce(p_data->>'packaging',''),coalesce(p_data->>'notes',''),p_data->'items') returning id into rid;
   return rid;
 end if;
 select * into o from public.prep_exchange_orders where id=p_order for update;
 if not found then raise exception 'Order unavailable' using errcode='42501';end if;
 if p_action='quote' then
   if p.id is null or p.status<>'published' or o.buyer_id=p_actor or lower(p.city)<>lower(o.city) or p.state<>o.state or not(o.method=any(p.methods)) or (o.requested_partner is not null and o.requested_partner<>p.id) then raise exception 'Order unavailable' using errcode='42501';end if;
   if o.status<>'requested' or o.ready_at<=now() then raise exception 'Order closed or deadline passed' using errcode='22023';end if;
   due:=(p_data->>'ready_at')::timestamptz; amount:=(p_data->>'amount_cents')::bigint;
   if due is null or due<=now() or due>o.ready_at or amount is null or amount not between 1 and 100000000 or coalesce(length(trim(p_data->>'scope')),0) not between 1 and 1600 or coalesce(length(trim(p_data->>'payment_terms')),0) not between 1 and 1000 then raise exception 'Complete quote, scope, payment terms and feasible deadline' using errcode='22023';end if;
   insert into public.prep_exchange_quotes(order_id,partner_id,amount_cents,scope,ready_at,payment_terms) values(o.id,p.id,amount,p_data->>'scope',due,p_data->>'payment_terms') on conflict(order_id,partner_id) do update set amount_cents=excluded.amount_cents,scope=excluded.scope,ready_at=excluded.ready_at,payment_terms=excluded.payment_terms where prep_exchange_quotes.status='quoted' returning id into rid;
   if rid is null then raise exception 'Quote no longer editable' using errcode='22023';end if;
   return rid;
 elsif p_action='accept' then
   if o.buyer_id<>p_actor then raise exception 'Order unavailable' using errcode='42501';end if;
   if o.status<>'requested' or o.ready_at<=now() then raise exception 'Order no longer available for acceptance' using errcode='22023';end if;
   select * into q from public.prep_exchange_quotes where id=p_quote and order_id=o.id and status='quoted' for update;
   if not found or q.ready_at<=now() or not exists(select 1 from public.prep_exchange_partners pp where pp.id=q.partner_id and pp.status='published' and not exists(select 1 from public.talent_profiles t where t.account_id=pp.owner_id and t.application_status in ('REMOVED','REVIEWING','PAUSED','REJECTED','INACTIVE'))) then raise exception 'Quote unavailable' using errcode='22023';end if;
   update public.prep_exchange_orders set selected_partner=q.partner_id,status='accepted',updated_at=now() where id=o.id;
   update public.prep_exchange_quotes set status=case when id=q.id then 'accepted' else 'declined' end where order_id=o.id;
   return o.id;
 elsif p_action='cancel' and o.buyer_id=p_actor and o.status='requested' then
   update public.prep_exchange_orders set status='cancelled',updated_at=now() where id=o.id;
   update public.prep_exchange_quotes set status='declined' where order_id=o.id and status='quoted';
 elsif p_action='start' and p.id=o.selected_partner and o.status='accepted' then
   update public.prep_exchange_orders set status='in_progress',updated_at=now() where id=o.id;
 elsif p_action='ready' and p.id=o.selected_partner and o.status='in_progress' then
   update public.prep_exchange_orders set status='ready',updated_at=now() where id=o.id;
 elsif p_action='complete' and o.buyer_id=p_actor and o.status='ready' then
   update public.prep_exchange_orders set status='completed',updated_at=now() where id=o.id;
 else raise exception 'Action not available' using errcode='42501';end if;
 return o.id;
end $$;
revoke all on function public.prep_exchange_action(uuid,text,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.prep_exchange_action(uuid,text,uuid,uuid,jsonb) to service_role;
