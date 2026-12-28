-- EPGP-19 section-scoped schedule change notifications.
-- This migration is intentionally staged in GitHub and is NOT applied to hosted Supabase.
create table if not exists public.epgp19_schedule_change_history (
  id uuid primary key default gen_random_uuid(),
  schedule_id bigint,
  section text not null check (section in ('A','B','C','D','E','F')),
  action text not null check (action in ('added','updated','deleted')),
  course text,
  faculty text,
  old_data jsonb,
  new_data jsonb,
  changed_by uuid,
  changed_at timestamptz not null default now()
);

create index if not exists epgp19_schedule_change_history_section_changed_idx
  on public.epgp19_schedule_change_history (section, changed_at desc);

alter table public.epgp19_schedule_change_history enable row level security;
revoke all on public.epgp19_schedule_change_history from anon, authenticated;
grant select on public.epgp19_schedule_change_history to authenticated;

drop policy if exists "EPGP-19 members read own section schedule changes" on public.epgp19_schedule_change_history;
create policy "EPGP-19 members read own section schedule changes"
  on public.epgp19_schedule_change_history
  for select to authenticated
  using (
    public.epgp_is_admin()
    or (
      public.epgp_batch() = '19'
      and exists (
        select 1 from public.epgp19_profiles p
        where p.id = (select auth.uid())
          and p.section = epgp19_schedule_change_history.section
      )
    )
  );

create or replace function public.capture_epgp19_schedule_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_row jsonb;
  new_row jsonb;
  row_data jsonb;
  change_action text;
begin
  if tg_op = 'INSERT' then
    new_row := to_jsonb(new);
    row_data := new_row;
    change_action := 'added';
  elsif tg_op = 'DELETE' then
    old_row := to_jsonb(old);
    row_data := old_row;
    change_action := 'deleted';
  else
    old_row := to_jsonb(old);
    new_row := to_jsonb(new);
    if old.class_date is not distinct from new.class_date
       and old.start_time is not distinct from new.start_time
       and old.end_time is not distinct from new.end_time
       and old.course is not distinct from new.course
       and old.faculty is not distinct from new.faculty
       and old.section is not distinct from new.section then
      return new;
    end if;

    if old.section is distinct from new.section then
      insert into public.epgp19_schedule_change_history
        (schedule_id, section, action, course, faculty, old_data, changed_by)
      values (old.id, old.section, 'deleted', old.course, old.faculty, old_row, auth.uid());
      insert into public.epgp19_schedule_change_history
        (schedule_id, section, action, course, faculty, new_data, changed_by)
      values (new.id, new.section, 'added', new.course, new.faculty, new_row, auth.uid());
      return new;
    end if;

    row_data := new_row;
    change_action := 'updated';
  end if;

  insert into public.epgp19_schedule_change_history
    (schedule_id, section, action, course, faculty, old_data, new_data, changed_by)
  values (
    case when tg_op = 'DELETE' then old.id else new.id end,
    row_data->>'section',
    change_action,
    row_data->>'course',
    row_data->>'faculty',
    old_row,
    new_row,
    auth.uid()
  );
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

revoke all on function public.capture_epgp19_schedule_change() from public, anon, authenticated;

drop trigger if exists epgp19_schedule_change_capture on public.epgp19_schedule;
create trigger epgp19_schedule_change_capture
  after insert or update or delete on public.epgp19_schedule
  for each row execute function public.capture_epgp19_schedule_change();
