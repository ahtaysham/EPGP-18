# Multi-Batch Foundation Test Plan

## Role and membership tests
- Anonymous user cannot read cohort membership or verification requests.
- Authenticated user can read only their own membership and their own verification request.
- Student cannot create or edit membership rows directly.
- Alumni request submission cannot set reviewer, approval, or active membership fields.
- Unverified request does not grant alumni access.
- Cohort administrator cannot grant platform-admin privileges.
- Platform admin actions are logged with actor and reason.

## Cohort isolation tests
- Student in cohort A cannot read restricted academic records for cohort B.
- Search, exports, dashboards and counts respect cohort visibility rules.
- Switching cohort in the UI never changes server-side authorization.
- A user with multiple active memberships sees only the cohorts assigned to that identity.

## Privacy tests
- Evidence bucket is private.
- Evidence URLs expire and cannot be guessed or reused by unauthorised accounts.
- Directory is opt-in and excludes private contact details.
- Reviewer notes are visible only to authorised reviewers and the requester where policy permits.
- Data export and deletion follow documented retention rules.

## Existing planner regression
- Existing EPGP-18 authentication and account recovery continue to work.
- Existing timetable, rescheduled sessions, notifications and calendar continue to work.
- Course-wise attendance values remain unchanged.
- Assignments, marksheets, groups and existing academic records remain available.
- No new service worker or manifest is registered from this prototype.
- Production branch and production Supabase project remain unchanged during development.

## Exit criteria
Do not merge or deploy until all critical tests pass in a disposable staging environment, the data model has been reviewed, and the product owner explicitly approves the release.
