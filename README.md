# EPGP-18 Quarter V Planner — V2

A static, GitHub Pages-ready planner for the EPGP-18 Quarter V schedule.

## Included

- `index.html` — planner application
- `assets/` — IIMK logo and campus artwork used by the page
- `.nojekyll` — prevents GitHub Pages/Jekyll from filtering files
- `SUPABASE-SETUP.md` — backend/auth configuration checklist

## Publish to `ahtaysham/EPGP-18`

1. Open https://github.com/ahtaysham/EPGP-18
2. Choose **Add file → Upload files**.
3. Extract this ZIP on your device.
4. Upload the *contents* of the `EPGP18-Planner-V2` folder (not the enclosing folder): `index.html`, `.nojekyll`, `README.md`, `SUPABASE-SETUP.md`, and `assets/`.
5. Commit to the `main` branch.
6. In **Settings → Pages**, choose **Deploy from a branch**, branch `main`, folder `/(root)`, then Save.

The expected public URL is: https://ahtaysham.github.io/EPGP-18/

## Important

- The browser app uses the Supabase publishable key only. It does not contain a service-role key.
- The planner itself is static and can load without signing in.
- The classmates directory requires successful IIMK email OTP authentication and the configured Supabase database policies.
- Configure Supabase Auth Site URL and Redirect URLs for the final GitHub Pages URL as described in `SUPABASE-SETUP.md`.
