-- EPGP Planner notifications. Review and apply in Supabase SQL Editor.
create table if not exists public.planner_notifications (
 id uuid primary key default gen_random_uuid(),
 recipient_user_id uuid not null references auth.users(id) on delete cascade,
 title text not null check (char_length(trim(title)) between 2 and 160),
 body text not null check (char_length(trim(body)) between 2 and 2000),
 priority text not null default 'normal' check (priority in ('normal','important','urgent')),
 channel text not null default 'both' check (channel in ('in_app','push','both')),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 read_at timestamptz,
 archived_at timestamptz,
 delivery_status text not null default 'pending' check (delivery_status in ('pending','sent','failed','not_requested')),
 delivered_at timestamptz
);
create index if not exists planner_notifications_recipient_created_idx on public.planner_notifications(recipient_user_id,created_at desc);
create table if not exists public.planner_push_subscriptions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 endpoint text not null unique, p256dh text not null, auth_key text not null,
 user_agent text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists planner_push_subscriptions_user_idx on public.planner_push_subscriptions(user_id);
alter table public.planner_notifications enable row level security;
alter table public.planner_push_subscriptions enable row level security;
drop policy if exists "Recipients read own planner notifications" on public.planner_notifications;
create policy "Recipients read own planner notifications" on public.planner_notifications for select to authenticated using (recipient_user_id=(select auth.uid()));
drop policy if exists "Recipients update own planner notifications" on public.planner_notifications;
create policy "Recipients update own planner notifications" on public.planner_notifications for update to authenticated using (recipient_user_id=(select auth.uid())) with check (recipient_user_id=(select auth.uid()));
drop policy if exists "Admins insert planner notifications" on public.planner_notifications;
create policy "Admins insert planner notifications" on public.planner_notifications for insert to authenticated with check (created_by=(select auth.uid()) and exists(select 1 from public.app_admins a where a.user_id=(select auth.uid()) and a.role='admin'));
drop policy if exists "Admins read planner notification delivery stats" on public.planner_notifications;
create policy "Admins read planner notification delivery stats" on public.planner_notifications for select to authenticated using (exists(select 1 from public.app_admins a where a.user_id=(select auth.uid()) and a.role='admin'));
drop policy if exists "Users manage own push subscriptions" on public.planner_push_subscriptions;
create policy "Users manage own push subscriptions" on public.planner_push_subscriptions for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));grant select,insert on public.planner_notifications to authenticated;
grant select,insert on public.planner_notifications to authenticated;
grant update (read_at, archived_at) on public.planner_notifications to authenticated;
grant select,insert,update,delete on public.planner_push_subscriptions to authenticated;
do $$ begin
 alter publication supabase_realtime add table public.planner_notifications;
exception when duplicate_object then null;
when undefined_object then raise notice 'Enable planner_notifications in Database > Publications.';
end $$;
