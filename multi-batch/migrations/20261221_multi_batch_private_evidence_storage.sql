-- EPGP Planner: private alumni verification evidence storage
-- DRAFT ONLY. Apply only after full review in a separate staging Supabase project.
-- Bucket is private; no public URLs or client-side admin bypass.
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'epgp-alumni-evidence',
  'epgp-alumni-evidence',
  false,
  10485760,
  array['application/pdf','image/jpeg','image/png']
)
on conflict (id) do update
set public = false,
    file_size_limit = 10485760,
    allowed_mime_types = array['application/pdf','image/jpeg','image/png'];

-- Object key convention:
-- <auth-user-uuid>/<verification-request-uuid>/<opaque-filename>
-- The request row must be created first and its evidence_object_path must equal
-- the exact object key. This prevents uploading arbitrary objects into the bucket.

drop policy if exists epgp_evidence_upload_own_request
  on storage.objects;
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

-- Applicant can read only the exact evidence object attached to their own request.
-- Platform admins can read evidence for review. No public or cohort-wide access.
drop policy if exists epgp_evidence_read_own_or_admin
  on storage.objects;
create policy epgp_evidence_read_own_or_admin
on storage.objects
for select to authenticated
using (
  bucket_id = 'epgp-alumni-evidence'
  and (
    exists (
      select 1
      from public.epgp_alumni_verification_requests r
      where r.evidence_object_path = storage.objects.name
        and r.user_id = (select auth.uid())
    )
    or public.epgp_is_platform_admin()
  )
);

-- Deliberately no UPDATE or DELETE policy for authenticated users.
-- Replacing/removing evidence requires a future audited admin workflow.
revoke all on storage.objects from anon;
commit;

-- STAGING TESTS REQUIRED:
-- 1. Anonymous upload/download denied.
-- 2. User A cannot upload into User B's prefix or attach to B's request.
-- 3. User cannot upload a different object key than the exact path on own request.
-- 4. User cannot read another user's evidence.
-- 5. Non-admin cannot read another user's evidence even with a guessed object key.
-- 6. Active platform admin can read evidence only through authenticated access.
-- 7. No authenticated update/delete is possible.
-- 8. MIME and 10 MiB bucket restrictions are enforced.
-- 9. Signed URLs, if later used, are short-lived and created only after an authorized read.
