-- Add ownership for new native employer postings; do not claim historic openings by email.
alter table public.talent_opportunities add column employer_account_id uuid references auth.users(id) on delete set null;
create index talent_opportunities_employer_idx on public.talent_opportunities(employer_account_id,created_at desc);
alter table public.talent_board_interests drop constraint talent_board_interests_status_check;
alter table public.talent_board_interests add constraint talent_board_interests_status_check check(status in ('saved','interested','withdrawn','reviewed','shortlisted','declined','selected'));
create function public.employer_opening_action(p_actor uuid,p_opening uuid,p_action text,p_interest uuid default null)
returns text language plpgsql set search_path='' as $$
declare o public.talent_opportunities%rowtype; i public.talent_board_interests%rowtype; n integer;
begin
 select * into o from public.talent_opportunities where id=p_opening and employer_account_id=p_actor and marketplace_lane='general' for update;
 if not found or exists(select 1 from public.talent_profiles where account_id=p_actor and application_status in ('REMOVED','REVIEWING','PAUSED','REJECTED','INACTIVE')) then raise exception 'Opening unavailable' using errcode='42501';end if;
 if p_action in ('close','cancel') then
  if o.status not in ('pending_review','open','filled') then raise exception 'Opening already closed' using errcode='22023';end if;
  if p_action='cancel' and exists(select 1 from public.talent_board_interests where opportunity_id=o.id and status='selected') then raise exception 'Contact selected applicants before closing; use close' using errcode='22023';end if;
  update public.talent_opportunities set status=case when p_action='cancel' then 'cancelled' else 'closed' end,talent_board_approved=false,updated_at=now() where id=o.id;
  return 'closed';
 end if;
 if o.status<>'open' or not o.talent_board_approved or (o.expires_at is not null and o.expires_at<=now()) or (o.work_date is not null and o.work_date<(now() at time zone 'America/New_York')::date) then raise exception 'Opening is not accepting applications' using errcode='22023';end if;
 select * into i from public.talent_board_interests where id=p_interest and opportunity_id=o.id for update;
 if not found or i.status not in ('interested','reviewed','shortlisted','selected') then raise exception 'Applicant unavailable' using errcode='22023';end if;
 if not exists(select 1 from public.talent_profiles where id=i.talent_profile_id and account_id is not null and application_status in ('PROFILE INCOMPLETE','ACTIVE','APPROVED','AVAILABLE NOW','MATCHED','BOOKED')) then raise exception 'Applicant is not eligible' using errcode='22023';end if;
 if p_action not in ('reviewed','shortlisted','declined','selected') or (i.status='selected' and p_action<>'selected') then raise exception 'Invalid applicant action' using errcode='22023';end if;
 if p_action='selected' then
  select count(*) into n from public.talent_board_interests where opportunity_id=o.id and status='selected' and id<>i.id;
  if n>=coalesce(o.workers_needed,1) then raise exception 'All positions are selected' using errcode='22023';end if;
 end if;
 update public.talent_board_interests set status=p_action,updated_at=now() where id=i.id;
 return p_action;
end $$;
revoke all on function public.employer_opening_action(uuid,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.employer_opening_action(uuid,uuid,text,uuid) to service_role;

create function public.worker_opening_action(p_actor uuid,p_opening uuid,p_action text,p_note text default '')
returns text language plpgsql set search_path='' as $$
declare o public.talent_opportunities%rowtype; t public.talent_profiles%rowtype; i public.talent_board_interests%rowtype; next_status text; n integer;
begin
 -- Serialize all actions per applicant as well as per opening, including the daily limit.
 perform pg_advisory_xact_lock(hashtextextended(p_actor::text,7894));
 select * into t from public.talent_profiles where account_id=p_actor and application_status in ('PROFILE INCOMPLETE','ACTIVE','APPROVED','AVAILABLE NOW','MATCHED','BOOKED');
 if not found then raise exception 'Connect an eligible Talent Passport first' using errcode='42501';end if;
 select * into o from public.talent_opportunities where id=p_opening for update;
 if not found or o.employer_account_id=p_actor then raise exception 'Opening unavailable' using errcode='42501';end if;
 select * into i from public.talent_board_interests where opportunity_id=o.id and talent_profile_id=t.id for update;
 if p_action='withdraw' then
  if i.id is null or i.status not in ('saved','interested','reviewed','shortlisted') then raise exception 'Cannot withdraw this application' using errcode='22023';end if;
  next_status:='withdrawn';
 else
  if o.status<>'open' or not o.talent_board_approved or (o.expires_at is not null and o.expires_at<=now()) or (o.work_date is not null and o.work_date<(now() at time zone 'America/New_York')::date) then raise exception 'Opening is no longer available' using errcode='22023';end if;
  if i.status in ('interested','reviewed','shortlisted','selected','declined') then raise exception 'Application already recorded' using errcode='22023';end if;
  if p_action='save' then next_status:='saved';
  elsif p_action='interest' then
   select count(*) into n from public.talent_board_interest_events where talent_profile_id=t.id and created_at>now()-interval '24 hours';
   if n>=10 then raise exception 'Daily application limit reached' using errcode='22023';end if;
   next_status:='interested';
  else raise exception 'Invalid action' using errcode='22023';end if;
 end if;
 insert into public.talent_board_interests(opportunity_id,talent_profile_id,status,note,updated_at) values(o.id,t.id,next_status,case when next_status='interested' then left(coalesce(p_note,''),400) else '' end,now()) on conflict(opportunity_id,talent_profile_id) do update set status=excluded.status,note=excluded.note,updated_at=now();
 if next_status='interested' then insert into public.talent_board_interest_events(talent_profile_id,opportunity_id,action) values(t.id,o.id,'interest');end if;
 return next_status;
end $$;
revoke all on function public.worker_opening_action(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.worker_opening_action(uuid,uuid,text,text) to service_role;
