-- EPGP Planner: audited private-evidence access history
-- ADDITIVE MIGRATION. DRAFT ONLY. REVIEW AND TEST IN DISPOSABLE STAGING.
begin;

create table if not exists public.epgp_admin_evidence_access_log (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  request_id uuid references public.epgp_alumni_verification_requests(id) on delete set null,
  event_type text not null check (event_type in ('signed_url_issued')),
  expires_in_seconds smallint not null check (expires_in_seconds between 1 and 300),
  occurred_at timestamptz not null default now()
);

create index if not exists epgp_evidence_access_time_idx
  on public.epgp_admin_evidence_access_log (occurred_at desc);
create index if not exists epgp_evidence_access_actor_idx
  on public.epgp_admin_evidence_access_log (actor_user_id, occurred_at desc);
create index if not exists epgp_evidence_access_request_idx
  on public.epgp_admin_evidence_access_log (request_id, occurred_at desc);

alter table public.epgp_admin_evidence_access_log enable row level security;
revoke all on public.epgp_admin_evidence_access_log from anon, authenticated;
grant select on public.epgp_admin_evidence_access_log to authenticated;
grant insert on public.epgp_admin_evidence_access_log to service_role;

drop policy if exists epgp_evidence_access_read_platform_admin
  on public.epgp_admin_evidence_access_log;
create policy epgp_evidence_access_read_platform_admin
on public.epgp_admin_evidence_access_log
for select to authenticated
using (public.epgp_is_platform_admin());

-- No client insert/update/delete policies. Only the authenticated Edge Function's
-- service-role client writes after validating the caller's JWT and admin role.
commit;

-- REVIEW NOTES:
-- 1. The log intentionally stores no object path, signed URL, evidence content,
--    reviewer note, or applicant contact information.
-- 2. A URL is issued only after its issuance event is successfully inserted.
-- 3. Deleting a verification request preserves the event with request_id set null.
-- 4. Define retention and privileged audit export before production.
