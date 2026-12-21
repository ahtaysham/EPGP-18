# Alumni verification workflow — state machine and API contract

## Status
Draft SQL only. Not executed. Requires the foundation, audit, admin service-layer, and private Storage migrations in a separate staging Supabase project.

## Request lifecycle
`pending → in_review → approved | rejected`

`in_review → needs_correction → pending → in_review → approved | rejected`

An administrator can also implement withdrawal later through a separately audited applicant RPC; the current workflow does not provide withdrawal.

## Applicant submission
Call `epgp_submit_alumni_verification_request` with:
- `p_batch_id`
- `p_full_name`
- optional `p_graduation_year`
- optional simple filename `p_evidence_filename` (PDF/JPG/JPEG/PNG)
- optional `p_evidence_description`

The server creates the request UUID and constructs the exact object key:
`<auth-user-uuid>/<request-uuid>/<filename>`.
The returned path is used for one private Storage upload with `upsert: false`. Do not send a full path from the client.

## Administrator review
- `epgp_admin_claim_alumni_request(request_id)`: atomically moves a pending request to in_review and assigns the reviewer.
- `epgp_admin_return_alumni_request(request_id, note)`: returns an in-review request to the applicant with a required correction note.
- `epgp_admin_review_alumni_request(request_id, approved|rejected, note)`: final decision. If approved, the active alumni membership is upserted in the same transaction. Revoked memberships cannot be silently restored.
- A request claimed by one admin can only be finally decided by that same admin.
- Admins cannot review their own request.

## Applicant correction
Call `epgp_resubmit_alumni_verification_request(request_id, filename, description)` only after the request is in `needs_correction`. It resets the request to pending and assigns a new exact object key. Upload the new file with `upsert: false`.

## Evidence access
Use the private bucket and RLS policy. Admin UI must not expose object paths or create signed URLs until a staging-tested, short-lived access flow is implemented. Do not log evidence paths or reviewer notes in browser telemetry.

## Known limitations / review gates
- MIME allowlisting is not file signature validation or malware scanning.
- Old evidence objects are retained after correction; no cleanup/retention workflow exists yet.
- The current request schema has one evidence path, so earlier evidence versions are not represented as a formal history table.
- Applicant withdrawal is not yet implemented.
- No student-facing submission UI or admin evidence viewer is connected yet.
- Security-definer function ownership, RLS behavior, audit attribution, and Storage policy behavior require staging tests.
- The SQL draft must be reviewed for lock ordering, race conditions, and Supabase Storage policy semantics before execution.


## Student portal
Source: `student/alumni-verification.html`.
- Email OTP sign-in for an Auth account.
- Cohort selector shows active and completed cohorts only.
- Applicant submits the request through the server-side RPC; the server generates the object key.
- File upload uses the private `epgp-alumni-evidence` bucket with `upsert: false`.
- Applicant can view their own request state and administrator correction note.
- Applicant can retry a failed initial upload or resubmit a correction file.
- The portal does not create public URLs or expose another applicant's records.

The source interface is not deployed or connected. Validate OTP redirect settings, bucket MIME behavior, RPC return shapes, Storage RLS, and upload failure recovery in staging before use.
