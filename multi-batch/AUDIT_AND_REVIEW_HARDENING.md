# Audit and review hardening — staging migration

File: `migrations/20261221_multi_batch_audit_hardening.sql`

## What this adds
- Append-only audit records for insert/update/delete operations on cohort, platform-admin, membership and alumni-verification tables.
- Platform-admin-only audit reads; no direct client insert/update/delete grants.
- Audit records capture actor UUID, operation, table, record, target user, cohort and before/after row snapshots.
- Prevents a platform administrator from reviewing their own alumni verification request.
- Tightens alumni request submission so applicants cannot pre-fill reviewer identity, reviewer notes or review timestamp.

## Important review points before staging
- Apply only after the base foundation migration has been reviewed and successfully applied in a disposable staging database.
- Confirm the migration role owns the trigger function/table and that trigger inserts work under the staging RLS configuration.
- Audit snapshots include evidence object paths and reviewer notes. Access is restricted to platform admins; confirm this retention/access model is acceptable.
- The trigger records the authenticated actor from `auth.uid()`; service-role or scheduled actions may have a null actor and should use a separately designed, explicit actor context.
- This migration does not define private Storage bucket policies, first-admin bootstrap, full reviewer state-machine RPCs, or column-level immutability for administrator updates.
- Do not run on the production Supabase project.

## Suggested staging tests
1. Student submits a request: one INSERT audit record; no reviewer fields set.
2. Student attempts to approve or update a request: denied.
3. Platform admin approves another user's request: UPDATE audit record includes actor and before/after status.
4. Platform admin attempts to review their own request: denied.
5. Membership activation/suspension and cohort status changes create audit records.
6. Non-admin cannot read audit rows or write/delete audit rows.
7. Deleting a user preserves audit history with actor/target UUID set null as applicable.
