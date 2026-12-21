-- EPGP Planner multi-batch/alumni foundation
-- REVIEW / STAGING ONLY. DO NOT RUN AGAINST PRODUCTION WITHOUT APPROVAL.
-- Additive tables only; no existing planner tables are altered.
begin;

create table if not exists public.epgp_batches (
  id uuid primary key default gen_random_uuid(),
  batch_code text not null unique,
  display_name text not null,
  programme_name text not null default 'Executive Post Graduate Programme',
  start_date date,
  end_date date,
  status text not null default 'planned'
    check (status in ('planned','active','completed','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint epgp_batches_code_format check (length(trim(batch_code)) between 2 and 40),
  constraint epgp_batches_name_format check (length(trim(display_name)) between 2 and 160),
  constraint epgp_batches_dates check (start_date is null or end_date is null or end_date >= start_date)
);

create table if not exists public.epgp_platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  admin_role text not null default 'platform_admin'
    check (admin_role in ('platform_admin','verification_admin')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table if not exists public.epgp_batch_memberships (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.epgp_batches(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_role text not null default 'student'
    check (member_role in ('student','alumni','cohort_admin')),
  membership_status text not null default 'pending'
    check (membership_status in ('pending','active','suspended','revoked')),
  verified_at timestamptz,
  verified_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(batch_id,user_id)
);

create table if not exists public.epgp_alumni_verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  requested_batch_id uuid not null references public.epgp_batches(id) on delete restrict,
  full_name text not null,
  graduation_year integer,
  evidence_object_path text,
  evidence_description text,
  status text not null default 'pending'
    check (status in ('pending','in_review','approved','rejected','withdrawn')),
  reviewer_id uuid references auth.users(id),
  reviewer_note text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint epgp_alumni_name_len check (length(trim(full_name)) between 2 and 160),
  constraint epgp_alumni_year_range check (graduation_year is null or graduation_year between 1950 and 2200),
  constraint epgp_alumni_evidence_path_len check (evidence_object_path is null or length(evidence_object_path) <= 500)
);

create index if not exists epgp_memberships_user_idx on public.epgp_batch_memberships(user_id);
create index if not exists epgp_memberships_batch_status_idx on public.epgp_batch_memberships(batch_id,membership_status);
create index if not exists epgp_alumni_requests_status_idx on public.epgp_alumni_verification_requests(status,submitted_at);
create index if not exists epgp_alumni_requests_user_idx on public.epgp_alumni_verification_requests(user_id);

create or replace function public.epgp_is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.epgp_platform_admins a
    where a.user_id = (select auth.uid()) and a.active = true
  );
$$;

revoke all on function public.epgp_is_platform_admin() from public;
grant execute on function public.epgp_is_platform_admin() to authenticated;

alter table public.epgp_batches enable row level security;
alter table public.epgp_platform_admins enable row level security;
alter table public.epgp_batch_memberships enable row level security;
alter table public.epgp_alumni_verification_requests enable row level security;

-- Cohort metadata is visible to authenticated users; only platform admins can mutate it.
drop policy if exists epgp_batches_read_authenticated on public.epgp_batches;
create policy epgp_batches_read_authenticated on public.epgp_batches
for select to authenticated using (true);
drop policy if exists epgp_batches_admin_all on public.epgp_batches;
create policy epgp_batches_admin_all on public.epgp_batches
for all to authenticated using (public.epgp_is_platform_admin())
with check (public.epgp_is_platform_admin());

-- Admin roster is never publicly readable; admins can inspect/manage it.
drop policy if exists epgp_platform_admins_admin_only on public.epgp_platform_admins;
create policy epgp_platform_admins_admin_only on public.epgp_platform_admins
for all to authenticated using (public.epgp_is_platform_admin())
with check (public.epgp_is_platform_admin());

-- Members can read their own memberships; platform admins can manage all.
drop policy if exists epgp_memberships_read_own_or_admin on public.epgp_batch_memberships;
create policy epgp_memberships_read_own_or_admin on public.epgp_batch_memberships
for select to authenticated
using (user_id = (select auth.uid()) or public.epgp_is_platform_admin());
drop policy if exists epgp_memberships_admin_insert on public.epgp_batch_memberships;
create policy epgp_memberships_admin_insert on public.epgp_batch_memberships
for insert to authenticated with check (public.epgp_is_platform_admin());
drop policy if exists epgp_memberships_admin_update on public.epgp_batch_memberships;
create policy epgp_memberships_admin_update on public.epgp_batch_memberships
for update to authenticated using (public.epgp_is_platform_admin())
with check (public.epgp_is_platform_admin());
drop policy if exists epgp_memberships_admin_delete on public.epgp_batch_memberships;
create policy epgp_memberships_admin_delete on public.epgp_batch_memberships
for delete to authenticated using (public.epgp_is_platform_admin());

-- Users may create and read only their own verification requests.
-- Review status and reviewer fields are admin-controlled (admin policy below).
drop policy if exists epgp_alumni_request_read_own_or_admin on public.epgp_alumni_verification_requests;
create policy epgp_alumni_request_read_own_or_admin on public.epgp_alumni_verification_requests
for select to authenticated
using (user_id = (select auth.uid()) or public.epgp_is_platform_admin());
drop policy if exists epgp_alumni_request_insert_own on public.epgp_alumni_verification_requests;
create policy epgp_alumni_request_insert_own on public.epgp_alumni_verification_requests
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and status = 'pending'
  and reviewer_id is null
  and reviewed_at is null
);
drop policy if exists epgp_alumni_request_admin_update on public.epgp_alumni_verification_requests;
create policy epgp_alumni_request_admin_update on public.epgp_alumni_verification_requests
for update to authenticated
using (public.epgp_is_platform_admin())
with check (public.epgp_is_platform_admin());

grant select on public.epgp_batches to authenticated;
grant select on public.epgp_batch_memberships to authenticated;
grant insert, select on public.epgp_alumni_verification_requests to authenticated;
grant update on public.epgp_alumni_verification_requests to authenticated;
grant select, insert, update, delete on public.epgp_platform_admins to authenticated;
grant insert, update, delete on public.epgp_batches to authenticated;
grant insert, update, delete on public.epgp_batch_memberships to authenticated;

commit;

-- BOOTSTRAP NOTE:
-- Do not add an admin through client-side signup or a public policy.
-- After staging review, a trusted project owner must insert the first admin
-- using a verified auth.users UUID in a controlled SQL session:
-- insert into public.epgp_platform_admins(user_id,admin_role)
-- values ('<verified-auth-user-uuid>','platform_admin');
--
-- STORAGE NOTE:
-- Create a PRIVATE bucket named epgp-alumni-evidence separately in staging.
-- Define object policies only after deciding the exact object-path convention.
-- Do not make evidence public or store signed URLs in this table.
