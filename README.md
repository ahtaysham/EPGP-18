# EPGP-18 Quarter V Planner — V2

Static GitHub Pages planner with an authenticated EPGP-18 cohort directory.

## What's included
- Quarter V planner and course explorer
- Course-wise classmates entry point
- IIMK campus and logo assets in `assets/`
- Email OTP sign-in for official `@iimk.ac.in` accounts
- Personal profile: name, roll number, section, city, centre and short bio
- Optional professional profile: designation, company, industry, previous organisation, LinkedIn URL, experience and professional introduction
- Private mobile number stored separately and not shown in the cohort directory
- Supabase schema migration for professional profile fields

## Deploy to GitHub Pages
1. Upload the *contents* of this folder to the repository root (not the enclosing folder).
2. In Settings → Pages, choose **Deploy from a branch**, `main`, and `/(root)`.
3. Wait for the Pages deployment to complete.

## Supabase
The frontend uses the V2 Supabase project URL and publishable key in `index.html`.
Apply `supabase/migrations/202612090001_add_professional_profile_fields.sql` to the same V2 project before using the new professional fields.

Email OTP provider configuration and the allowed redirect URLs must be configured in Supabase Auth. The frontend restricts entered emails to `@iimk.ac.in`; this alone is not a substitute for configuring Auth and testing the provider.

## Privacy
Only signed-in cohort users can use the cohort directory under the configured RLS policies. Professional fields are optional: blank fields remain undisclosed. Mobile numbers are stored in `private_contacts`, which should retain owner-only RLS policies. Do not put a Supabase service-role key in this static frontend.


<!-- Trigger PostHog analytics refresh after repository configuration -->


<!-- Deploy network-wide analytics tracking and platform report -->
