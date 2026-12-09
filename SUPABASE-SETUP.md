# Supabase setup — EPGP-18 Planner V2

The frontend is configured for the separate V2 project:

- Project ref: `wkouqhuxuvifkobtzgak`
- Region: `ap-south-1` (Mumbai)
- Project URL: `https://wkouqhuxuvifkobtzgak.supabase.co`
- Frontend key: publishable key (`sb_publishable_…`) embedded in `index.html`

Never put a Supabase `service_role` key in this repository.

## Database

The V2 database schema and row-level security policies were applied and checked in the project. It uses:

- `public.cohort_profiles` — shared student profile fields
- `public.private_contacts` — each user's own private mobile number
- `public.course_enrollments` — course roster membership

RLS is enabled. Cohort profile and enrollment access is limited to authenticated IIMK-domain users; private contact rows are restricted to their owner. The frontend never queries other users' mobile numbers.

## Required Auth configuration after GitHub Pages is live

1. Open the Supabase dashboard for project `wkouqhuxuvifkobtzgak`.
2. Go to **Authentication → URL Configuration**.
3. Set **Site URL** to `https://ahtaysham.github.io/EPGP-18/`.
4. Add `https://ahtaysham.github.io/EPGP-18/` to the allowed Redirect URLs, then save.
5. Go to **Authentication → Providers → Email** and ensure email OTP sign-in is enabled.
6. In **Authentication → Email Templates**, configure the email template to display the numeric OTP token using `{{ .Token }}` (rather than relying only on a magic-link URL). The page asks the student to enter the 6-digit code.
7. Test with an official `@iimk.ac.in` email address. Check SMTP delivery and spam folders. For reliable cohort-wide delivery, configure a custom SMTP provider in Supabase.

The page checks the email domain before requesting an OTP, but frontend checks are not a security boundary. Supabase RLS/Auth policies remain the enforcement layer.

## Classmates flow

- Every course card has a **View classmates** action.
- The selected course is retained while the user signs in.
- Students must sign in before any roster names/profile details are displayed.
- Students can edit their own profile and course enrolments.
- Mobile numbers are stored separately and remain private to the account owner.


## Professional profile fields (V2 update)

Apply `supabase/migrations/202612090001_add_professional_profile_fields.sql` in the SQL Editor of project `wkouqhuxuvifkobtzgak` (or run the equivalent migration through Supabase). This adds optional professional profile fields to `public.cohort_profiles`. Do not run it against the legacy Supabase project.
