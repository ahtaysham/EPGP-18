# Administrator evidence review

## Status
Source-only. The private Storage migration and schema are drafts; no project has been changed. The Edge Function is not deployed.

## Access flow
1. The signed-in administrator requests access to one verification request.
2. The Edge Function validates the Supabase user JWT and calls `epgp_is_platform_admin()` as that user.
3. Only after the role check, a server-side service-role client reads the request's exact evidence object path.
4. The function returns a 60-second signed URL from the private `epgp-alumni-evidence` bucket.
5. The browser opens the short-lived URL. The bucket remains private; no public URL is stored.

The browser never receives the service-role key or raw object path. Required Edge Function secrets: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. Do not commit secret values.

## Evidence access audit

- Every successful signed-URL issuance is inserted into `epgp_admin_evidence_access_log` by the Edge Function after JWT and platform-admin checks.
- The function fails closed: if the audit insert fails, it does not return the signed URL.
- The log stores administrator UUID, verification request UUID, event type, URL lifetime, and timestamp. It does not store object paths, signed URLs, evidence content, or reviewer notes.
- The authenticated admin console shows the latest evidence-access events alongside the existing reviewer/admin audit trail.
- `migrations/20261221_multi_batch_evidence_access_audit.sql` is a draft only and has not been executed.

## Staging tests
- Unauthenticated requests are denied.
- Authenticated non-admin receives 403.
- Active platform admin can obtain a URL only for an existing request with an attached evidence object.
- Missing evidence returns 404; malformed UUID is rejected.
- Signed URL expires after 60 seconds.
- Bucket remains private and no public URL is created.
- Verify pop-up behavior on supported mobile and desktop browsers.
- Verify that each successful signed-link issuance appears in the evidence access log and reviewer summary.

## Limitations
- No file signature validation or malware scanning.
- Signed-link issuance is recorded in a dedicated evidence-access log; it is separate from the row-change audit log.
- A signed URL is a bearer link during its short lifetime; administrators must not copy or share it.
- The function is not deployed and no live evidence is accessible through the current app.
