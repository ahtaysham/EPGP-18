# Cohort administration preview

Open `index.html` for the multi-batch portal overview or `cohort-admin.html` for the cohort registry and roster pre-check.

## What this screen demonstrates
- Sequential internal cohort-code generation: EPGP-18, EPGP-19, EPGP-20, then EPGP-21 and onward.
- Separate display name, programme dates, source reference and lifecycle status.
- New cohort records are saved as drafts.
- Activation is blocked until a display name and source reference are supplied.
- Roster CSV structure pre-check detects missing identifier columns, inconsistent row widths and duplicate email/roll-number values.

## Explicit limitations
- This is a browser-only prototype. Records use localStorage in the current browser.
- No authentication, role enforcement, Supabase writes, roster upload, identity matching, invitations or audit log is implemented.
- The CSV pre-check is a convenience check, not a security or identity verification control.
- Do not paste real student or alumni personal data into this demo.
- Do not treat EPGP-19/20 sample entries as confirmed real cohorts.


## Membership administration preview

Open `membership-admin.html` to review the synthetic membership queue, inspect the membership register, toggle demo access status and view the local activity trail.

- Approval/rejection and suspend/reactivate actions update only in-memory browser data.
- The page has no authentication, Supabase connection, email delivery, evidence access or persistent storage.
- The activity trail is illustrative; it is not the production audit table.
- Use synthetic data only. Never enter real student or alumni records.
