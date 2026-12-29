-- Additive extension: existing profiles, IDs and private media stay untouched.
create table public.talent_passport_studios (
  talent_profile_id uuid primary key references public.talent_profiles(id) on delete cascade,
  draft jsonb not null default '{}'::jsonb check (jsonb_typeof(draft)='object' and octet_length(draft::text)<=24000),
  published jsonb check (published is null or (jsonb_typeof(published)='object' and octet_length(published::text)<=24000)),
  published_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.talent_passport_studios enable row level security;
revoke all on public.talent_passport_studios from public, anon, authenticated;
grant select, insert, update, delete on public.talent_passport_studios to service_role;
comment on table public.talent_passport_studios is 'Owner drafts and explicit public snapshots; verified server routes only.';
