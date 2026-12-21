-- EPGP Planner: trusted admin service layer
-- DRAFT ONLY. Apply only to a disposable staging Supabase project after review.
-- This migration does not touch existing planner tables or production.
begin;

-- Remove direct client-side writes to the new administrative tables.
-- Reads remain governed by the RLS policies from the foundation migrations.
revoke insert, update, delete on public.epgp_batches from authenticated;
revoke insert, update, delete on public.epgp_batch_memberships from authenticated;
revoke update on public.epgp_alumni_verification_requests from authenticated;
revoke insert, update, delete on public.epgp_platform_admins from authenticated;

-- Cohort creation: all privileged changes happen inside a trusted RPC.
create or replace function public.epgp_admin_create_batch(
  p_batch_code text,
  p_display_name text,
  p_start_date date default null,
  p_end_date date default null,
  p_programme_name text default 'Executive Post Graduate Programme'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if (select auth.uid()) is null or not public.epgp_is_platform_admin() then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;
  if p_batch_code is null or length(trim(p_batch_code)) not between 2 and 40 then
    raise exception 'Invalid cohort code' using errcode = '22023';
  end if;
  if p_display_name is null or length(trim(p_display_name)) not between 2 and 160 then
    raise exception 'A valid cohort display name is required' using errcode = '22023';
  end if;
  if p_start_date is not null and p_end_date is not null and p_end_date < p_start_date then
    raise exception 'Cohort end date cannot precede start date' using errcode = '22023';
  end if;

  insert into public.epgp_batches
    (batch_code, display_name, programme_name, start_date, end_date, status)
  values
    (upper(trim(p_batch_code)), trim(p_display_name),
     coalesce(nullif(trim(p_programme_name), ''), 'Executive Post Graduate Programme'),
     p_start_date, p_end_date, 'planned')
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.epgp_admin_set_batch_status(
  p_batch_id uuid,
  p_new_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_status text;
begin
  if (select auth.uid()) is null or not public.epgp_is_platform_admin() then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;
  if p_new_status is null or p_new_status not in ('planned','active','completed','archived') then
    raise exception 'Invalid cohort status' using errcode = '22023';
  end if;

  select status into v_old_status
  from public.epgp_batches where id = p_batch_id for update;
  if not found then raise exception 'Cohort not found' using errcode = 'P0002'; end if;

  if not (
    (v_old_status = 'planned' and p_new_status in ('planned','active','archived')) or
    (v_old_status = 'active' and p_new_status in ('active','completed','archived')) or
    (v_old_status = 'completed' and p_new_status in ('completed','archived')) or
    (v_old_status = 'archived' and p_new_status = 'archived')
  ) then
    raise exception 'Unsupported cohort lifecycle transition: % to %', v_old_status, p_new_status
      using errcode = '22023';
  end if;

  update public.epgp_batches set status = p_new_status, updated_at = now()
  where id = p_batch_id;
end;
$$;

-- Review a request and atomically activate the alumni membership on approval.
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

  update public.epgp_alumni_verification_requests
  set status = p_decision,
      reviewer_id = (select auth.uid()),
      reviewer_note = nullif(trim(p_reviewer_note), ''),
      reviewed_at = now(),
      updated_at = now()
  where id = p_request_id;

  if p_decision = 'approved' then
    insert into public.epgp_batch_memberships
      (batch_id, user_id, member_role, membership_status, verified_at, verified_by)
    values
      (v_request.requested_batch_id, v_request.user_id, 'alumni', 'active',
       now(), (select auth.uid()))
    on conflict (batch_id, user_id) do update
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

-- Controlled membership status changes. Membership identity and cohort cannot be
-- reassigned by this operation; transfer requires a separate reviewed workflow.
create or replace function public.epgp_admin_set_membership_status(
  p_membership_id uuid,
  p_new_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_status text;
begin
  if (select auth.uid()) is null or not public.epgp_is_platform_admin() then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;
  if p_new_status is null or p_new_status not in ('active','suspended','revoked') then
    raise exception 'Invalid membership status' using errcode = '22023';
  end if;

  select membership_status into v_old_status
  from public.epgp_batch_memberships where id = p_membership_id for update;
  if not found then raise exception 'Membership not found' using errcode = 'P0002'; end if;
  if v_old_status = 'revoked' and p_new_status <> 'revoked' then
    raise exception 'Revoked memberships cannot be reactivated; submit a new request' using errcode = '22023';
  end if;

  update public.epgp_batch_memberships
  set membership_status = p_new_status, updated_at = now()
  where id = p_membership_id;
end;
$$;

revoke all on function public.epgp_admin_create_batch(text,text,date,date,text) from public, anon;
revoke all on function public.epgp_admin_set_batch_status(uuid,text) from public, anon;
revoke all on function public.epgp_admin_review_alumni_request(uuid,text,text) from public, anon;
revoke all on function public.epgp_admin_set_membership_status(uuid,text) from public, anon;

grant execute on function public.epgp_admin_create_batch(text,text,date,date,text) to authenticated;
grant execute on function public.epgp_admin_set_batch_status(uuid,text) to authenticated;
grant execute on function public.epgp_admin_review_alumni_request(uuid,text,text) to authenticated;
grant execute on function public.epgp_admin_set_membership_status(uuid,text) to authenticated;

commit;

-- STAGING VALIDATION REQUIRED:
-- * Verify function owner is a trusted migration role with intended RLS bypass.
-- * Verify auth.uid() and epgp_is_platform_admin() behave as expected in RPC calls.
-- * Verify audit triggers from the preceding migration capture RPC-driven writes.
-- * Verify non-admin RPC calls fail and direct table writes fail.
-- * Verify request approval + membership activation are atomic.
-- * Verify no change to existing EPGP-18 tables, login, attendance, calendar or notifications.
-- * Admin bootstrap, private Storage policies, and roster import remain separate work.
