-- EPGP Planner: alumni verification workflow state machine and submission RPCs
-- DRAFT ONLY. Requires the foundation, audit, and admin service-layer migrations.
-- Do not execute until reviewed and tested in a separate staging project.
begin;

-- Expand request states to include an explicit correction loop.
alter table public.epgp_alumni_verification_requests
  drop constraint if exists epgp_alumni_verification_requests_status_check;
alter table public.epgp_alumni_verification_requests
  add constraint epgp_alumni_verification_requests_status_check
  check (status in ('pending','in_review','needs_correction','approved','rejected','withdrawn'));

-- Applicants submit through this RPC. The server generates the request UUID and
-- constructs the exact private Storage key; clients never choose a full object path.
create or replace function public.epgp_submit_alumni_verification_request(
  p_batch_id uuid,
  p_full_name text,
  p_graduation_year integer default null,
  p_evidence_filename text default null,
  p_evidence_description text default null
)
returns table (request_id uuid, evidence_object_path text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_request_id uuid := gen_random_uuid();
  v_path text;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_full_name is null or length(trim(p_full_name)) not between 2 and 160 then
    raise exception 'Enter a valid full name' using errcode = '22023';
  end if;
  if p_graduation_year is not null and p_graduation_year not between 1950 and 2200 then
    raise exception 'Invalid graduation year' using errcode = '22023';
  end if;
  if p_evidence_filename is not null then
    if p_evidence_filename !~ '^[A-Za-z0-9_-]{1,80}\.(pdf|jpg|jpeg|png)$' then
      raise exception 'Evidence filename must be a simple PDF, JPG, JPEG or PNG filename' using errcode = '22023';
    end if;
    v_path := v_user_id::text || '/' || v_request_id::text || '/' || p_evidence_filename;
  end if;

  if not exists (
    select 1 from public.epgp_batches b
    where b.id = p_batch_id and b.status in ('active','completed')
  ) then
    raise exception 'Selected cohort is not open for alumni verification' using errcode = '22023';
  end if;

  insert into public.epgp_alumni_verification_requests
    (id,user_id,requested_batch_id,full_name,graduation_year,
     evidence_object_path,evidence_description,status)
  values
    (v_request_id,v_user_id,p_batch_id,trim(p_full_name),p_graduation_year,
     v_path,nullif(trim(p_evidence_description),''),'pending');

  return query select v_request_id, v_path;
end;
$$;

-- Applicant may resubmit only after an administrator explicitly requests correction.
-- A new request-specific filename is required; old evidence is retained pending
-- the separately defined retention/cleanup process.
create or replace function public.epgp_resubmit_alumni_verification_request(
  p_request_id uuid,
  p_evidence_filename text,
  p_evidence_description text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_path text;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_evidence_filename is null
     or p_evidence_filename !~ '^[A-Za-z0-9_-]{1,80}\.(pdf|jpg|jpeg|png)$' then
    raise exception 'A valid PDF, JPG, JPEG or PNG filename is required' using errcode = '22023';
  end if;

  v_path := v_user_id::text || '/' || p_request_id::text || '/' || p_evidence_filename;

  update public.epgp_alumni_verification_requests
  set evidence_object_path = v_path,
      evidence_description = nullif(trim(p_evidence_description),''),
      status = 'pending',
      reviewer_id = null,
      reviewer_note = null,
      reviewed_at = null,
      updated_at = now()
  where id = p_request_id
    and user_id = v_user_id
    and status = 'needs_correction';

  if not found then
    raise exception 'Only your request marked for correction can be resubmitted' using errcode = '42501';
  end if;
  return v_path;
end;
$$;

-- Claim a pending request for review. Row lock prevents two admins claiming it.
create or replace function public.epgp_admin_claim_alumni_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not public.epgp_is_platform_admin() then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;

  update public.epgp_alumni_verification_requests
  set status = 'in_review',
      reviewer_id = (select auth.uid()),
      updated_at = now()
  where id = p_request_id
    and status = 'pending'
    and user_id <> (select auth.uid());

  if not found then
    raise exception 'Request is unavailable, already claimed, or belongs to this administrator' using errcode = '22023';
  end if;
end;
$$;

-- Return request to applicant for more evidence or clarification.
create or replace function public.epgp_admin_return_alumni_request(
  p_request_id uuid,
  p_reviewer_note text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not public.epgp_is_platform_admin() then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;
  if p_reviewer_note is null or length(trim(p_reviewer_note)) not between 5 and 2000 then
    raise exception 'A correction note between 5 and 2000 characters is required' using errcode = '22023';
  end if;

  update public.epgp_alumni_verification_requests
  set status = 'needs_correction',
      reviewer_id = (select auth.uid()),
      reviewer_note = trim(p_reviewer_note),
      reviewed_at = now(),
      updated_at = now()
  where id = p_request_id
    and status = 'in_review'
    and user_id <> (select auth.uid());

  if not found then
    raise exception 'Only an in-review request belonging to another user can be returned' using errcode = '22023';
  end if;
end;
$$;

-- Ensure final approve/reject decisions are made only by the admin who claimed
-- the request, unless it was still pending and is being decided directly.
create or replace function public.epgp_admin_review_alumni_request(
  p_request_id uuid,
  p_decision text,
  p_reviewer_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.epgp_alumni_verification_requests%rowtype;
  v_membership_id uuid;
begin
  if (select auth.uid()) is null or not public.epgp_is_platform_admin() then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('approved','rejected') then
    raise exception 'Decision must be approved or rejected' using errcode = '22023';
  end if;
  if p_reviewer_note is not null and length(p_reviewer_note) > 2000 then
    raise exception 'Reviewer note is too long' using errcode = '22023';
  end if;

  select * into v_request
  from public.epgp_alumni_verification_requests
  where id = p_request_id
  for update;

  if not found then raise exception 'Verification request not found' using errcode = 'P0002'; end if;
  if v_request.user_id = (select auth.uid()) then
    raise exception 'Administrators cannot review their own request' using errcode = '42501';
  end if;
  if v_request.status not in ('pending','in_review') then
    raise exception 'Only pending or in-review requests can be decided' using errcode = '22023';
  end if;
  if v_request.status = 'in_review' and v_request.reviewer_id <> (select auth.uid()) then
    raise exception 'Only the administrator who claimed this request can decide it' using errcode = '42501';
  end if;

  update public.epgp_alumni_verification_requests
  set status = p_decision,
      reviewer_id = (select auth.uid()),
      reviewer_note = nullif(trim(p_reviewer_note), ''),
      reviewed_at = now(),
      updated_at = now()
  where id = p_request_id;

  if p_decision = 'approved' then
    insert into public.epgp_batch_memberships
      (batch_id,user_id,member_role,membership_status,verified_at,verified_by)
    values
      (v_request.requested_batch_id,v_request.user_id,'alumni','active',now(),(select auth.uid()))
    on conflict (batch_id,user_id) do update
      set member_role = 'alumni',
          membership_status = 'active',
          verified_at = now(),
          verified_by = (select auth.uid()),
          updated_at = now()
      where public.epgp_batch_memberships.membership_status <> 'revoked'
    returning id into v_membership_id;

    if v_membership_id is null then
      raise exception 'A revoked membership cannot be restored through alumni approval; use a separately reviewed reinstatement workflow'
        using errcode = '22023';
    end if;
  end if;

  return v_membership_id;
end;
$$;

-- Replace Storage insert policy so a correction resubmission can upload to the
-- new exact key. Existing object update/upsert remains disallowed.
drop policy if exists epgp_evidence_upload_own_request on storage.objects;
create policy epgp_evidence_upload_own_request
on storage.objects
for insert to authenticated
with check (
  bucket_id = 'epgp-alumni-evidence'
  and split_part(name, '/', 1) = (select auth.uid())::text
  and split_part(name, '/', 2) <> ''
  and split_part(name, '/', 3) <> ''
  and position('/' in substring(name from length(split_part(name, '/', 1)) + length(split_part(name, '/', 2)) + 3)) = 0
  and exists (
    select 1
    from public.epgp_alumni_verification_requests r
    where r.id::text = split_part(storage.objects.name, '/', 2)
      and r.user_id = (select auth.uid())
      and r.status = 'pending'
      and r.evidence_object_path = storage.objects.name
  )
);

-- Prevent clients from bypassing the submission RPC and pre-populating reviewer fields.
revoke insert on public.epgp_alumni_verification_requests from authenticated;
grant select on public.epgp_alumni_verification_requests to authenticated;

revoke all on function public.epgp_submit_alumni_verification_request(uuid,text,integer,text,text) from public, anon;
revoke all on function public.epgp_resubmit_alumni_verification_request(uuid,text,text) from public, anon;
revoke all on function public.epgp_admin_claim_alumni_request(uuid) from public, anon;
revoke all on function public.epgp_admin_return_alumni_request(uuid,text) from public, anon;
revoke all on function public.epgp_admin_review_alumni_request(uuid,text,text) from public, anon;

grant execute on function public.epgp_submit_alumni_verification_request(uuid,text,integer,text,text) to authenticated;
grant execute on function public.epgp_resubmit_alumni_verification_request(uuid,text,text) to authenticated;
grant execute on function public.epgp_admin_claim_alumni_request(uuid) to authenticated;
grant execute on function public.epgp_admin_return_alumni_request(uuid,text) to authenticated;
grant execute on function public.epgp_admin_review_alumni_request(uuid,text,text) to authenticated;

commit;

-- STAGING TESTS REQUIRED:
-- * Applicant cannot insert/update/delete verification rows directly.
-- * Applicant can submit only for active/completed cohort and own Auth UUID.
-- * Server-generated object path cannot be forged; malformed filenames rejected.
-- * Upload allowed only for exact pending request path; no overwrite/update/delete.
-- * Admin claim is atomic; another admin cannot claim or decide claimed request.
-- * Admin can return in-review request; applicant can resubmit only needs_correction.
-- * Applicant cannot change reviewer identity/note/status directly.
-- * Approval/rejection is atomic with membership upsert and revoked-membership guard.
-- * Admin cannot act on own request; all transitions appear in audit log.
