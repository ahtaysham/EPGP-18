-- EPGP Planner: transactional alumni notification outbox
-- DRAFT ONLY. Do not execute until reviewed and tested in isolated staging.
begin;

create table if not exists public.epgp_notification_outbox (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.epgp_alumni_verification_requests(id) on delete cascade,
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in (
    'request_submitted','correction_requested','request_resubmitted',
    'request_approved','request_rejected'
  )),
  delivery_status text not null default 'pending'
    check (delivery_status in ('pending','processing','sent','failed')),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  provider_message_id text,
  last_error text,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  sent_at timestamptz
);

create index if not exists epgp_notification_outbox_pending_idx
  on public.epgp_notification_outbox (created_at)
  where delivery_status in ('pending','failed');

create index if not exists epgp_notification_outbox_request_idx
  on public.epgp_notification_outbox (request_id, created_at desc);

alter table public.epgp_notification_outbox enable row level security;
revoke all on public.epgp_notification_outbox from public, anon, authenticated;
grant select, insert, update on public.epgp_notification_outbox to service_role;

create or replace function public.epgp_enqueue_alumni_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event text;
begin
  if tg_op = 'INSERT' then
    v_event := 'request_submitted';
  elsif old.status is distinct from new.status then
    v_event := case
      when old.status = 'in_review' and new.status = 'needs_correction' then 'correction_requested'
      when old.status = 'needs_correction' and new.status = 'pending' then 'request_resubmitted'
      when new.status = 'approved' then 'request_approved'
      when new.status = 'rejected' then 'request_rejected'
      else null
    end;
  end if;

  if v_event is not null then
    insert into public.epgp_notification_outbox
      (request_id, recipient_user_id, event_type)
    values (new.id, new.user_id, v_event);
  end if;
  return new;
end;
$$;

drop trigger if exists epgp_alumni_notification_enqueue on public.epgp_alumni_verification_requests;
create trigger epgp_alumni_notification_enqueue
after insert or update of status on public.epgp_alumni_verification_requests
for each row execute function public.epgp_enqueue_alumni_notification();

-- Atomically claim work. A crashed worker's processing rows can be reclaimed
-- after 10 minutes; delivery uses a stable outbox ID as provider idempotency key.
create or replace function public.epgp_claim_alumni_notifications(p_limit integer default 20)
returns table (
  id uuid,
  request_id uuid,
  recipient_user_id uuid,
  event_type text,
  attempt_count integer
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 100 then
    raise exception 'Batch limit must be between 1 and 100' using errcode = '22023';
  end if;

  return query
  with candidates as (
    select o.id
    from public.epgp_notification_outbox o
    where o.delivery_status in ('pending','failed')
       or (o.delivery_status = 'processing' and o.claimed_at < now() - interval '10 minutes')
    order by o.created_at
    for update skip locked
    limit p_limit
  )
  update public.epgp_notification_outbox o
  set delivery_status = 'processing',
      claimed_at = now(),
      attempt_count = o.attempt_count + 1,
      last_error = null
  from candidates c
  where o.id = c.id
  returning o.id, o.request_id, o.recipient_user_id, o.event_type, o.attempt_count;
end;
$$;

revoke all on function public.epgp_claim_alumni_notifications(integer) from public, anon, authenticated;
grant execute on function public.epgp_claim_alumni_notifications(integer) to service_role;

commit;

-- Staging tests:
-- * Request insert enqueues exactly one request_submitted event.
-- * needs_correction, resubmission, approval and rejection enqueue one event each.
-- * Admin claim (pending -> in_review) creates no email.
-- * Authenticated/anon users cannot read or mutate the outbox or call claim RPC.
-- * Two concurrent workers cannot claim the same row.
-- * Failed delivery retries; processing rows older than 10 minutes are reclaimable.
-- * Deleting a request/user cascades queued notification records; confirm retention policy.
