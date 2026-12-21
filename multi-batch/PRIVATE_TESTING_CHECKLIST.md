# Private page-by-page test plan

## Safety boundary
- All work stays on `multi-batch-alumni-foundation`.
- Do not merge to `main`, change GitHub Pages settings, deploy a public URL, or alter production `v2/index.html`.
- Do not connect to production Supabase project `wkouqhuxuvifkobtzgak` or the unidentified existing project.
- Use synthetic demo data only. Never paste real student/alumni data, private contacts, OTPs, credentials, or evidence files into the demo.
- The HTML test launcher is a convenience, not access control. Repository visibility and access controls still apply.

## Test inventory

| Page / screen | Checks | Expected result | Status |
|---|---|---|---|
| Private test lab | Launcher, links, checklist persistence, reset | Links open correct branch files; checklist remains local to browser | Not tested |
| Main portal — Overview | Initial load, responsive header, summary cards | No console errors or clipped content | Not tested |
| Main portal — Academic hub | Tab navigation and cohort label | Correct panel opens; clearly marked planned integration | Not tested |
| Main portal — Community | Tab navigation, search behavior | Panel and controls behave consistently | Not tested |
| Main portal — Alumni network | Tab navigation and role-specific content | No unintended access claims; demo data clearly illustrative | Not tested |
| Main portal — Admin review | Demo queue and approve/reject | Changes remain browser-demo state only | Not tested |
| Main portal — role switcher | Student, alumni, administrator | Relevant text/actions update; no real permissions implied | Not tested |
| Main portal — cohort selector | EPGP-18/19/20 sample records | Cohort labels/content update; sample cohorts clearly marked | Not tested |
| Cohort admin — registry | List, create draft, sequential code | Draft record created locally; no database request | Not tested |
| Cohort admin — validation | Required fields, dates, duplicate code | Invalid input blocked with useful message | Not tested |
| Cohort admin — CSV pre-check | Header, row lengths, duplicate email/roll number | Invalid file structure reported; no upload occurs | Not tested |
| Membership admin — queue | Search, cohort filter, status filter | Matching synthetic requests shown | Not tested |
| Membership admin — decisions | Approve/reject, suspend/reactivate | Local demo state and activity trail update | Not tested |
| Student alumni portal — config | Invalid URL, production URL block, empty key | Production URL rejected; no production connection | Not tested |
| Student alumni portal — sign-in | OTP form layout and validation | UI reviewed only until separate staging exists | Not tested |
| Student alumni portal — request form | Cohort, name, graduation year, evidence, description | Form controls and validation reviewed with dummy data only | Not tested |
| Student alumni portal — requests | Status and correction state rendering | State labels and correction note layout reviewed | Not tested |
| Admin portal — config | Development URL validation and production block | Production URL rejected; config not persisted | Not tested |
| Admin portal — sign-in | OTP and admin gate | UI reviewed only until separate staging exists | Not tested |
| Admin portal — cohorts | Create, list, lifecycle actions | Requires reviewed staging schema; do not test against production | Blocked |
| Admin portal — alumni review | Claim, return for correction, approve/reject | Requires staging RPCs and test identities | Blocked |
| Admin portal — memberships | Suspend/reactivate | Requires staging RPCs and test identities | Blocked |
| Admin portal — audit | Row-change and evidence-access history | Requires staging tables and seeded test events | Blocked |
| Evidence viewer | Authorisation, signed URL, audit event, expiry | Requires deployed staging Edge Function and private test evidence | Blocked |
| Email notifications | Submit/correction/resubmit/approve/reject events | Requires staging outbox, test sender and worker | Blocked |

## Cross-cutting acceptance checks
- [ ] Every visible link and button has a defined action.
- [ ] No JavaScript console errors or failed local asset requests.
- [ ] No horizontal overflow at 360px, 390px, 768px and desktop widths.
- [ ] Keyboard navigation and visible focus work.
- [ ] Form labels, error messages and status changes are understandable.
- [ ] Text contrast is readable in supported themes.
- [ ] Demo actions never claim that a real account, membership, verification or notification was changed.
- [ ] No production URL, key, service-role secret, real personal data or evidence is present in source.
- [ ] Existing EPGP-18 regression testing is performed separately and only after a safe integration plan is approved.

## Test evidence
Record browser/device, page, steps, expected result, actual result, screenshot reference, severity and retest status. Do not put personal data or secrets in screenshots.

## Release gate
A page is not marked passed merely because its source exists. Mark it passed only after opening it and completing its checks. Backend-dependent screens remain **Blocked** until an isolated staging project is available, migrations are reviewed, and dedicated test identities are provisioned. No public release or production merge occurs without explicit owner approval.
