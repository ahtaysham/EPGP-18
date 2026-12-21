# Security and data model

## Identity
- Canonical person key: Supabase Auth `auth.users.id` (UUID).
- Email is mutable and must not be used as a permanent alumni key.
- Cohort membership is represented by `epgp_batch_memberships`; a user may belong to multiple cohorts.
- Never merge two Auth UUIDs based only on matching names or email strings. Recovery must be verified and audited.

## Trust boundaries
- A requested cohort is not an approved membership.
- A submitted alumni verification request does not grant alumni access.
- Only an active platform-admin record can approve membership in the initial foundation.
- Do not grant admin privileges based on client-side flags, local storage, email domains, or user-submitted form fields.

## Evidence privacy
- Evidence is optional only where trusted historical records already establish identity.
- Store files in a private bucket; persist object paths, not public URLs.
- Reviewers should access evidence through short-lived signed URLs.
- Define retention and deletion periods before collecting documents. Collect only the minimum necessary evidence.
- Do not expose reviewer notes or evidence paths in public directory/profile queries.

## Cohort data scoping
Any future cohort-owned tables must include `batch_id` and policies that verify active membership for that same batch. A platform-wide admin role is not implied by cohort-admin membership. Directory visibility should be a separately configurable consent setting.

## Rollout safeguards
- Migration in this folder is a draft and has not been run.
- Run it first in a disposable staging project and test policies with real role-separated test accounts.
- Review the SQL for the exact Supabase/Postgres version and existing grants before staging execution.
- Production migration requires backup, maintenance plan, explicit approval, and regression tests of existing EPGP-18 features.
