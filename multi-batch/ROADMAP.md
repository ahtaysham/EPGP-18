# Implementation roadmap

## Phase 1 — Foundation
- [x] Isolated GitHub development branch
- [x] Initial cohort/membership/alumni verification schema draft
- [x] Security and rollout specification
- [x] Student/alumni/admin workflow specification
- [x] Standalone responsive portal prototype (sample data only)
- [x] Security and regression test plan
- [ ] Review SQL and run tests in disposable staging only

## Phase 2 — Cohort administration
- [x] Browser-only cohort registry prototype with sequential internal codes
- [x] Draft-first cohort lifecycle and activation guard
- [x] Roster CSV structure pre-check (no upload or identity matching)
- [x] Additive audit and self-review hardening migration draft
- [ ] Review SQL/RLS, admin bootstrap, audit access and trigger behavior
- [x] Draft trusted admin RPC service layer for cohort creation/lifecycle, alumni review and membership status\n- [x] Revoke direct authenticated-client writes to protected admin tables in the service-layer draft\n- [ ] Review RPC ownership, grants, RLS behavior and audit capture in disposable staging\n- [x] Build authenticated browser admin interface using email OTP and admin-role gate\n- [x] Wire cohort, alumni review, membership status and audit views to planned Supabase RPC/table APIs\n- [ ] Apply reviewed migrations and validate the interface in disposable staging\n- [ ] Implement authenticated cohort CRUD and admin audit trail in disposable staging
- [ ] Implement trusted roster import with preview, matching and duplicate resolution
- [ ] Implement membership approval, suspension and transfer

## Phase 3 — Student workspace
- [ ] Batch-aware schedule, attendance, courses, tasks, marksheets, notifications
- [ ] Keep existing EPGP-18 experience as the first cohort adapter
- [ ] Ensure every academic record is scoped to the correct batch

## Phase 4 — Alumni portal
- [ ] Alumni profile and directory with opt-in visibility
- [ ] Mentorship, events, jobs/referrals, and professional networking
- [ ] Archived academic access according to cohort and institutional permissions

## Phase 5 — Pilot and release
- [ ] Pilot with one verified new cohort and a small alumni group
- [ ] Test access isolation, account recovery, privacy, mobile responsiveness, and existing planner regression
- [ ] Production release only after explicit approval


## Security hardening — in progress
- [x] Draft private alumni evidence bucket and owner/admin-only Storage RLS policies
- [x] Document evidence upload sequence, access model, and negative security tests
- [ ] Review and test Storage policies in a separate staging project
- [ ] Add server-side file signature validation and malware scanning
- [ ] Define evidence retention, withdrawal, and deletion workflow
- [ ] Add audited evidence viewer to the admin UI after staging validation


## Alumni verification workflow — source implementation
- [x] Draft server-generated request IDs and private evidence object keys
- [x] Draft applicant submit/resubmit RPCs
- [x] Draft admin claim, correction, approve and reject transitions
- [x] Add claim/correction controls to admin source UI
- [ ] Build student-facing submission and correction upload UI
- [ ] Add secure admin evidence viewing after staging tests
- [ ] Validate state transitions, audit events, Storage policies and concurrency in staging


## Student-facing alumni portal — source implementation
- [x] Add OTP sign-in and runtime-only development project configuration
- [x] Add cohort selection and applicant verification form
- [x] Add private evidence upload and failed-upload retry flow
- [x] Add applicant request-status view and correction resubmission
- [ ] Validate auth settings, RPCs, Storage RLS and upload behavior in staging
- [ ] Add secure admin evidence preview and signed URL issuance
- [ ] Add email notifications for status changes and correction requests

## Alumni email notifications — source implementation
- [x] Add transactional notification outbox draft and status-transition enqueue trigger
- [x] Add server-side Edge Function source with Resend adapter and environment-only secrets
- [x] Add minimal privacy-safe email templates for submit, correction, resubmit, approval and rejection
- [ ] Review SQL grants, worker authentication, concurrency, retry and retention semantics
- [ ] Configure verified sender and provider secrets in isolated staging only
- [ ] Deploy Edge Function and trusted scheduler to staging; test all transitions and failure modes
- [ ] Enable live delivery only after explicit approval


## Administrator evidence review — source implementation
- [x] Add admin-only Edge Function with JWT and database admin-role checks
- [x] Issue 60-second signed URLs only after authorization and evidence lookup
- [x] Add View evidence action to admin console without displaying object paths
- [x] Document deployment requirements and negative staging tests
- [x] Add evidence-view audit event migration draft; confirm retention requirements
- [x] Add admin console evidence-access history view (source only)\n- [ ] Deploy and validate against private Storage in isolated staging only
