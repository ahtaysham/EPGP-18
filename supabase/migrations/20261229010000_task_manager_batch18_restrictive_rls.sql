-- Enforce EPGP-18 isolation across shared Academic Task Manager tables.
-- Existing batch18_only policies are permissive. PostgreSQL combines permissive
-- policies with OR, so a broader SELECT/INSERT/UPDATE/DELETE policy can bypass
-- the intended batch check. A restrictive policy is ANDed with permissive
-- policies and makes the batch boundary authoritative for every operation.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'academic_tasks',
    'task_assignees',
    'task_groups',
    'task_group_members',
    'task_subtasks'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'DROP POLICY IF EXISTS batch18_restrictive_guard ON public.%I',
      t
    );
    EXECUTE format(
      'CREATE POLICY batch18_restrictive_guard ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (public.epgp_batch() = %L) WITH CHECK (public.epgp_batch() = %L)',
      t, '18', '18'
    );
  END LOOP;
END
$$;

COMMENT ON POLICY batch18_restrictive_guard ON public.academic_tasks IS
'Restricts all Academic Task Manager operations to EPGP-18 even when other permissive policies grant access.';
