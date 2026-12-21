-- EPGP Planner multi-batch foundation: audit and review hardening
-- ADDITIVE FOLLOW-UP MIGRATION. STAGING ONLY. NOT EXECUTED.
-- Review against the exact staging schema before applying.
begin;

create table if not exists public.epgp_admin_audit_log (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  table_name text not null,
  record_id text not null,
  target_user_id uuid references auth.users(id) on delete set null,
  batch_id uuid references public.epgp_batches(id) on delete set null,
  old_data jsonb,
  new_data jsonb,
  occurred_at timestamptz not null default now()
);

create index if not exists epgp_admin_audit_log_time_idx
  on public.epgp_admin_audit_log (occurred_at desc);
create index if not exists epgp_admin_audit_log_target_idx
  on public.epgp_admin_audit_log (target_user_id, occurred_at desc);
create index if not exists epgp_admin_audit_log_batch_idx
  on public.epgp_admin_audit_log (batch_id, occurred_at desc);

alter table public.epgp_admin_audit_log enable row level security;
revoke all on public.epgp_admin_audit_log from anon, authenticated;
grant select on public.epgp_admin_audit_log to authenticated;

drop policy if exists epgp_audit_read_platform_admin on public.epgp_admin_audit_log;
create policy epgp_audit_read_platform_admin
on public.epgp_admin_audit_log
for select to authenticated
using (public.epgp_is_platform_admin());

-- Trigger-owned insert path only. No client INSERT/UPDATE/DELETE policy is created.
create or replace function public.epgp_write_admin_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb;
  v_new jsonb;
  v_record_id text;
  v_target_user_id uuid;
  v_batch_id uuid;
  v_action text;
begin
  if tg_op = 'INSERT' then
    v_old := null;
    v_new := to_jsonb(new);
    v_action := 'INSERT';
  elsif tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    v_action := 'UPDATE';
  elsif tg_op = 'DELETE' then
    v_old := to_jsonb(old);
    v_new := null;
    v_action := 'DELETE';
  else
    raise exception 'Unsupported audit operation: %', tg_op;
  end if;

  v_record_id := coalesce(v_new->>'id', v_old->>'id',
                          v_new->>'user_id', v_old->>'user_id', 'unknown');

  v_target_user_id := coalesce(
    nullif(v_new->>'user_id','')::uuid,
    nullif(v_old->>'user_id','')::uuid
  );

  v_batch_id := coalesce(
    nullif(v_new->>'batch_id','')::uuid,
    nullif(v_old->>'batch_id','')::uuid,
    nullif(v_new->>'requested_batch_id','')::uuid,
    nullif(v_old->>'requested_batch_id','')::uuid
  );

  insert into public.epgp_admin_audit_log
    (actor_user_id, action, table_name, record_id, target_user_id,
     batch_id, old_data, new_data)
  values
    ((select auth.uid()), v_action, tg_table_name, v_record_id,
     v_target_user_id, v_batch_id, v_old, v_new);

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

revoke all on function public.epgp_write_admin_audit() from public, anon, authenticated;

drop trigger if exists epgp_batches_audit on public.epgp_batches;
create trigger epgp_batches_audit
after insert or update or delete on public.epgp_batches
for each row execute function public.epgp_write_admin_audit();

drop trigger if exists epgp_platform_admins_audit on public.epgp_platform_admins;
create trigger epgp_platform_admins_audit
after insert or update or delete on public.epgp_platform_admins
for each row execute function public.epgp_write_admin_audit();

drop trigger if exists epgp_memberships_audit on public.epgp_batch_memberships;
create trigger epgp_memberships_audit
after insert or update or delete on public.epgp_batch_memberships
for each row execute function public.epgp_write_admin_audit();

drop trigger if exists epgp_alumni_requests_audit on public.epgp_alumni_verification_requests;
create trigger epgp_alumni_requests_audit
after insert or update or delete on public.epgp_alumni_verification_requests
for each row execute function public.epgp_write_admin_audit();

-- Prevent a platform admin from approving/rejecting their own alumni request.
drop policy if exists epgp_alumni_request_admin_update
  on public.epgp_alumni_verification_requests;
create policy epgp_alumni_request_admin_update
on public.epgp_alumni_verification_requests
for update to authenticated
using (
  public.epgp_is_platform_admin()
  and user_id <> (select auth.uid())
)
with check (
  public.epgp_is_platform_admin()
  and user_id <> (select auth.uid())
);

-- Tighten the self-submission policy: applicants cannot pre-populate reviewer fields.
drop policy if exists epgp_alumni_request_insert_own
  on public.epgp_alumni_verification_requests;
create policy epgp_alumni_request_insert_own
on public.epgp_alumni_verification_requests
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and status = 'pending'
  and reviewer_id is null
  and reviewer_note is null
  and reviewed_at is null
);

commit;

-- REVIEW NOTES:
-- 1. Audit JSON stores old/new row snapshots, including restricted evidence paths
--    and reviewer notes. Only platform admins can SELECT the audit table.
-- 2. Validate trigger execution and auth.uid() under the actual staging migration
--    role. Never grant direct writes to the audit table.
-- 3. This does not define Storage object policies or solve first-admin bootstrap.
-- 4. This does not yet enforce column-level immutability of request fields for
--    administrators; add a reviewed RPC/state machine before production use.
