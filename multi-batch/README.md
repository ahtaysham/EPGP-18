# EPGP Planner — Multi-Batch & Alumni Foundation

## Development safety
- This work is isolated on `multi-batch-alumni-foundation`.
- Production branch `main`, `v2/index.html`, current authentication, and the existing Supabase project are not modified by this foundation.
- No paid Supabase branch is required. The SQL migration is prepared for review and is **not executed** against production.
- The existing EPGP-18 planner remains the reference application until a separately tested integration is approved.

## Internal cohort-code convention
The platform will use the following internal identifiers:
- `EPGP-18`
- `EPGP-19`
- `EPGP-20`
- Sequentially thereafter: `EPGP-21`, `EPGP-22`, etc.

These are EPGP Planner internal cohort codes. They do not claim to be the official IIM Kozhikode naming convention. Each cohort record must separately store its verified display name, programme dates, status, and roster source. Do not infer start/end dates or member lists from the internal code.

## Product model
One platform supports multiple EPGP cohorts and alumni, with a shared identity and cohort-scoped academic data.

### Roles
- **Student:** access to their active cohort's academic workspace and community.
- **Alumni:** access to alumni directory, professional profile, mentorship, events, jobs/referrals, and permitted archived cohort resources.
- **Cohort administrator:** manage one or more assigned cohorts, subject to central admin approval.
- **Platform administrator:** approve identities, manage cohorts, memberships, and audit records.

A user may hold a membership in more than one cohort over time. Supabase Auth UUID is the durable identity key; email is a contact/login attribute, not the cohort identity.

## Onboarding and verification
1. User signs in through the existing supported authentication mechanism.
2. User selects or requests an internal cohort code; no user-created cohort is trusted automatically.
3. Existing students can be matched against a trusted roster.
4. Alumni submit a request with cohort and evidence reference. Evidence is stored privately and reviewed by an authorised administrator.
5. Admin approves or rejects; every decision is audited.
6. Alumni status is granted only after approval. Email domain alone is not proof of alumni identity.
7. Users are encouraged to add and verify a durable personal email before institutional access ends. Account recovery must preserve the same Auth UUID where possible; never create duplicate identities merely because an old email is inaccessible.

## Initial cohort registry
`EPGP-18` is the first known cohort reference. `EPGP-19`, `EPGP-20`, and subsequent codes are approved internal identifiers; their official display names, dates, status, and rosters must still be confirmed before activation.

## Data separation
Every new cohort-owned record must carry a `batch_id` (or reference a parent record that does). Reads and writes must be scoped by verified membership and role. Do not expose evidence files publicly.

## Delivery phases
1. **Foundation (this branch):** schema, security model, onboarding/admin workflow specification.
2. **Staging:** create a free local/test Supabase environment or use a disposable test project; validate migrations and RLS with separate student, alumni, cohort-admin, and platform-admin accounts.
3. **Integration:** connect the new modules to the existing planner only after a schema and auth compatibility review.
4. **Pilot:** invite a small verified cohort; test recovery, privacy, and cross-cohort isolation.
5. **Production:** only after explicit approval, deploy additive migrations and release through a controlled change plan.

## Required acceptance tests
- Student A cannot read Student B's private profile or membership.
- A member of Cohort A cannot read Cohort B's restricted academic data.
- An unverified alumni request grants no alumni privileges.
- Only an authorised administrator can approve requests or assign admin roles.
- Evidence objects are private; only requester and authorised reviewers can access them.
- Every approval/rejection and privileged membership change is auditable.
- Existing EPGP-18 login, schedule, attendance, tasks, notifications, and records remain unchanged during the pilot.

## Free development route
Use GitHub branch commits and local SQL review. No paid Supabase branch, production SQL execution, or production credentials are required to prepare this foundation.


## Admin interface build

- Authenticated admin UI: `admin/index.html`.
- Uses Supabase email OTP with account creation disabled; the user must already have an Auth account.
- Calls `epgp_is_platform_admin()` before revealing admin screens.
- Uses the cohort creation/lifecycle, alumni review and membership status RPCs from the admin service-layer draft.
- Reads the audit table through its admin-only RLS policy.
- Does not use a service-role key or bypass database authorization from the browser.
- The interface is committed on the development branch only. It is not deployed and cannot operate until the foundation, audit and admin service-layer migrations are reviewed and applied to a separate staging project.
- Private evidence file access and roster import are not yet implemented.


## Private alumni evidence storage
- `PRIVATE_EVIDENCE_STORAGE.md` documents the private evidence bucket, ownership checks, access rules, upload sequence, and staging security tests.
- `migrations/20261221_multi_batch_private_evidence_storage.sql` is a draft only; it has not been executed.
- Evidence storage remains disconnected until a separate staging Supabase project is available and the SQL is reviewed and approved.


## Alumni verification workflow
- `ALUMNI_VERIFICATION_WORKFLOW.md` defines applicant submission, admin claim, correction, approval/rejection, and the request state machine.
- `migrations/20261221_multi_batch_alumni_verification_workflow.sql` is a draft only and has not been executed.
- The admin source includes claim-review and request-correction controls; it requires the separate staging schema and is not live-connected.


## Student alumni verification portal
- `student/alumni-verification.html` is the student-facing source interface for email OTP sign-in, cohort selection, alumni request submission, private evidence upload, request status, correction notes, and corrected evidence resubmission.
- The portal requires a separate development Supabase URL and publishable key entered at runtime; production project URL is blocked.
- It calls the draft applicant RPCs and private Storage bucket. It is not operational until the migrations are reviewed and applied to an isolated staging project.
- No production credentials, service-role key, or evidence files are embedded in the source.

## Alumni email notifications
- `ALUMNI_EMAIL_NOTIFICATIONS.md` documents the notification outbox, event triggers, provider setup gates, and staging tests.
- `migrations/20261221_multi_batch_alumni_notifications.sql` is a draft-only outbox and enqueue/claim migration.
- `supabase/functions/send-alumni-notifications/index.ts` is a server-side Resend adapter; secrets are environment-only and never included in browser code.
- No provider, verified sender, scheduler, Edge Function deployment, secrets, or live database changes have been configured. Email notifications are not live.


## Administrator evidence review
- `admin/index.html` includes a View evidence action that calls the admin-only Edge Function without displaying raw object paths.
- `supabase/functions/admin-alumni-evidence-url/index.ts` validates the user JWT and database admin role before issuing a 60-second signed URL from the private bucket.
- `ADMIN_EVIDENCE_REVIEW.md` documents the access flow and staging tests.
- Source-only: the function is not deployed, no Supabase project has been changed, and no live evidence is accessible through the current app.


## Audited evidence access history
- `migrations/20261221_multi_batch_evidence_access_audit.sql` adds an admin-readable log for signed evidence-link issuance; it is a draft only.
- The evidence URL Edge Function records a successful issuance before returning the 60-second signed URL and fails closed if the audit insert fails.
- The admin console shows the latest evidence access events alongside the existing administrative audit trail.
- The log records issuance, not proof that a file was opened, downloaded, or read. Retention and staging validation remain open.


## Private test lab
- `test-lab/index.html` is a branch-only launcher for the sample portal, cohort admin demo, membership admin demo, authenticated admin source UI, and student alumni verification source UI.
- `PRIVATE_TESTING_CHECKLIST.md` contains the page-by-page and cross-cutting review matrix.
- The launcher stores checklist ticks in the local browser only. It is not an access-control system and must not be published.
- Backend-dependent admin/student flows remain blocked until a separate staging Supabase project is available and the draft migrations are reviewed and tested.
- No GitHub Pages setting, production branch, production planner file, or Supabase project was changed as part of this test-lab work.
