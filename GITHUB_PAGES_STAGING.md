# EPGP-18 GitHub Pages staging

This branch prepares a **manual, isolated GitHub Pages staging deployment** from the merged `test-login` code.

## Safety
- Netlify is not modified and remains the current live host.
- No Supabase project, database, schema, user, redirect URL, or authentication setting is changed.
- This workflow runs only when manually dispatched from this branch.
- Do not change the custom domain or DNS as part of this staging test.

## Enable and run
1. In GitHub, open **Settings → Pages** for `ahtaysham/EPGP-18`.
2. Set the build/deployment source to **GitHub Actions**. Do not select a branch publishing source.
3. Open **Actions → GitHub Pages staging deployment → Run workflow**.
4. Select branch `deploy/github-pages-staging` and run it.
5. When complete, open the deployment URL shown by the workflow. The expected project-site URL pattern is `https://ahtaysham.github.io/EPGP-18/`.

## Important compatibility gate
GitHub Pages serves static files only; it does not execute Netlify Functions. The merged PostHog administrator-query endpoint is a Netlify Function, and the Planner currently calls it using a Netlify-specific route. Therefore:
- Browser-side PostHog event capture can run on GitHub Pages.
- The administrator traffic dashboard's privileged PostHog query will not work on GitHub Pages until a separate server-side endpoint is implemented and tested.
- Never put `POSTHOG_PERSONAL_API_KEY` in HTML, JavaScript, repository files, GitHub Pages secrets consumed by client-side code, or browser storage.
- Do not weaken the Supabase administrator check or expose privileged PostHog queries to anonymous visitors.

## Authentication compatibility gate
The static site uses the existing Supabase project. Before testing sign-in on the GitHub Pages origin, the owner must add the exact GitHub Pages URL to the Supabase Auth allowed redirect URLs. This is a user-controlled configuration step and has intentionally not been performed. Do not change the production Site URL or remove existing Netlify redirect URLs.

## QA before any domain cutover
- Confirm the Pages workflow completed successfully.
- Verify CSS, images, manifest, service worker and project-subpath URLs.
- Verify Supabase OTP sign-in and sign-out only after the GitHub Pages redirect URL is authorized.
- Verify course planner, calendar, attendance, directory and other core views.
- Verify PostHog browser events arrive in project 831885.
- Keep the administrator analytics panel marked unavailable until a secure backend endpoint has passed authorization and data tests.
- Keep Netlify as the rollback host. No DNS/custom-domain cutover is authorized by this branch.

## Rollback
No rollback is needed to preserve the current live site: simply stop using the GitHub Pages staging URL. Netlify and its production data remain unchanged.
