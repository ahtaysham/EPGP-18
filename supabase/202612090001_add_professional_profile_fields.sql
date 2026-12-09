-- EPGP-18 Planner V2: professional profile fields
-- Optional fields are shared with signed-in cohort members only when populated.
alter table public.cohort_profiles
  add column if not exists designation text,
  add column if not exists company text,
  add column if not exists industry text,
  add column if not exists previous_organisation text,
  add column if not exists linkedin_url text,
  add column if not exists professional_experience text,
  add column if not exists professional_bio text;
