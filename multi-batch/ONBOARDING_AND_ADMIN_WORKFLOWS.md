# Onboarding and administration workflows

## Student onboarding
1. User authenticates through the approved platform identity provider.
2. User requests access to a cohort using an official cohort code.
3. System checks a trusted roster or places the request in a review queue.
4. Admin verifies identity and activates the membership.
5. User sees only the active cohort workspace and permitted shared resources.

## Alumni onboarding
1. User authenticates or completes controlled account recovery.
2. User selects the cohort they graduated from and submits minimum required details.
3. System checks a trusted historical alumni roster where available.
4. If no trusted match exists, user may submit supporting evidence through a private upload flow.
5. Verification admin reviews the evidence and records approve/reject with a reason.
6. On approval, a batch membership is activated with role `alumni`.
7. User can separately opt into public-to-members directory visibility and mentorship participation.

## Administrator workflow
- Platform administrator creates a cohort only after confirming the official cohort code, display name, dates and roster source.
- Roster import runs in preview mode first and reports duplicates, missing identifiers and ambiguous matches.
- Admins cannot approve their own alumni request.
- Every membership change records actor, target user, cohort, prior state, new state, timestamp and reason.
- Reviewer evidence access is time-limited and should not be retained in browser logs or exports.
- Deactivation and account recovery must preserve an audit trail.

## Required profile fields
Minimum: display name, verified membership, cohort, member role.
Optional and consent-based: professional title, employer, industry, location at city/region level, biography, LinkedIn URL, mentorship interests, directory visibility.
Never expose personal email, phone, evidence files or reviewer notes in a public directory by default.

## Cohort naming
EPGP-18 is the initial known reference. EPGP-19, EPGP-20 and year-range labels in the preview are illustrative placeholders until confirmed against official programme records.


## Alumni verification workflow implementation
The detailed request lifecycle and RPC contract are documented in `ALUMNI_VERIFICATION_WORKFLOW.md`. The source admin queue supports claiming pending requests, returning in-review requests for correction, and final approval/rejection. These controls require the draft SQL to be reviewed and applied in an isolated staging project before use.
