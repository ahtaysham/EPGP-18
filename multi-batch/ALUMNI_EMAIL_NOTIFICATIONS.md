# Alumni email notifications

## Status
Source-only implementation. The SQL is a draft and has not been executed. The Edge Function has not been deployed. No email provider, sender domain, scheduler, or secrets have been configured. Nothing in this feature is live.

## Events
The database trigger enqueues:
- `request_submitted` when a new verification request is created.
- `correction_requested` when an administrator moves an in-review request to needs-correction.
- `request_resubmitted` when the applicant submits the correction.
- `request_approved` after approval.
- `request_rejected` after rejection.

Claiming a request for review does not send an email. Notifications contain no evidence, reviewer note, cohort data, or sensitive decision rationale. The recipient signs in to see request details.

## Architecture
1. A transaction changing the verification request also inserts a minimal outbox event.
2. A trusted worker invokes `epgp_claim_alumni_notifications`; row locks with `SKIP LOCKED` prevent concurrent workers claiming the same job.
3. The Edge Function resolves the recipient email using the server-side Supabase service role and sends a minimal message through Resend.
4. The outbox row is marked sent or failed. Failed rows can be retried; processing rows older than ten minutes can be reclaimed.
5. The outbox is not readable or writable by anon/authenticated clients.

The function requires a trusted scheduler or operator to invoke it with `x-worker-secret`. Do not call it from the student portal. A production-grade deployment should use a dedicated scheduled invocation, rate limits, monitoring, and a documented dead-letter/retry policy.

## Required environment secrets
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `RESEND_API_KEY`
- `EMAIL_FROM` — sender address on a verified Resend domain
- `WORKER_SECRET` — high-entropy secret used by the trusted scheduler

No secret belongs in GitHub source, browser storage, or client-side JavaScript. The service-role key must exist only in the Edge Function environment.

## Setup gates
- Choose and verify an email-sending domain with Resend, or replace the provider adapter.
- Create secrets only in the isolated staging project.
- Configure an authenticated scheduler/cron invocation. Do not expose the worker secret to users.
- Test every event, recipient resolution, retry, duplicate invocation, provider outage, and privacy behavior.
- Decide retention for sent/failed outbox rows and whether request deletion should cascade.
- Consider a maximum attempt count and dead-letter state before production.
- Add alerting for repeated failures and avoid logging recipient email addresses or request evidence.

## Important delivery semantics
Email is an asynchronous best-effort notification, not the source of truth. The portal request status remains authoritative. The Resend idempotency key is the outbox UUID so a retry after a provider-success/database-update failure does not intentionally create a second email. Verify provider idempotency retention and behavior before relying on it.

## Files
- `migrations/20261221_multi_batch_alumni_notifications.sql`
- `supabase/functions/send-alumni-notifications/index.ts`
