# Trusted admin service layer — staging draft

File: `migrations/20261221_multi_batch_admin_service_layer.sql`

## Purpose

Move privileged cohort and membership mutations behind authenticated PostgreSQL RPCs. The migration revokes direct authenticated-client writes to the new administrative tables and exposes narrowly scoped functions.

## RPC operations

- `epgp_admin_create_batch`: creates a cohort in `planned` status after validating code, display name and date order.
- `epgp_admin_set_batch_status`: enforces forward-only lifecycle transitions (planned → active → completed → archived, with planned/active also able to archive).
- `epgp_admin_review_alumni_request`: permits an active platform admin to approve or reject another person's pending/in-review request. Approval and alumni membership activation/upsert occur in the same transaction.
- `epgp_admin_set_membership_status`: allows active, suspended or revoked status changes. A revoked membership cannot be reactivated through this function.

All functions use `SECURITY DEFINER`, an empty search path, explicit fully qualified objects, an authenticated caller check and `epgp_is_platform_admin()`. Execute is revoked from public/anon and granted to authenticated; authorization is checked inside each function.

## Important limitations and review items

- This is a SQL draft only. It has not been executed or tested against any Supabase project.
- Function ownership must be a trusted migration role. Verify the actual owner, RLS behavior, grants and `auth.uid()` behavior in disposable staging.
- The cohort creation function currently creates a planned cohort; editing display name/dates and roster import require separate reviewed RPCs.
- Membership transfer between cohorts is intentionally not supported by the status function.
- Alumni approval creates or updates the membership for the requested cohort. Confirm whether an existing student membership should be converted to alumni or whether role history is required before pilot.
- The existing audit triggers should record function-driven table writes; prove this with role-separated staging tests.
- A first-admin bootstrap process, private Storage bucket/object policies, signed evidence access, reviewer state-machine extensions, and roster import are still outstanding.
- Do not run these migrations against production or merge to `main` without explicit approval.

## Required staging tests

1. Anonymous and non-admin users cannot execute privileged actions successfully.
2. Authenticated non-admin direct INSERT/UPDATE/DELETE against protected tables fails.
3. Active platform admin can create a planned cohort; invalid dates/codes/names fail.
4. Invalid or backwards cohort lifecycle transitions fail.
5. Admin cannot review their own alumni request.
6. Two concurrent reviews cannot both decide the same request; only pending/in-review states are accepted.
7. Approval creates or activates exactly one alumni membership in the requested cohort, atomically with the request decision.
8. Rejection does not create a membership.
9. Revoked membership cannot be reactivated through the status RPC; suspended membership can be reactivated.
10. Audit records capture actor, operation and before/after values for every RPC mutation.
11. Existing EPGP-18 authentication, timetable, attendance, calendar, marksheets and notifications remain unchanged.

Use separate test identities for applicant, non-admin member and platform admin. Never use real student/alumni records in test fixtures.
