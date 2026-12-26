# Durable background jobs

The worker polls a TiDB-backed queue. NATS is not needed for this topology. Business code must enqueue through `jobs.EnqueueEntTx` (Ent) or `jobs.EnqueueTx` (`database/sql`) in the same transaction as the business mutation. Committing creates both; rollback removes both. Job payloads should contain record references, not credentials or unnecessary personal data.

Idempotency keys are unique, and reusing a key with a different kind or canonical JSON payload is rejected. JSON integers retain their original precision. Claims use conditional updates, random ownership tokens, a 30-second lease and a 10-second heartbeat. A failed handler retries with bounded exponential backoff, up to five attempts by default. `telegram.alert` has 20 attempts, about three hours, and is claimed only by the [Telegram bot](telegram-bot.md)'s own loop (card #1152). An exhausted or abandoned final lease becomes a failed job. Handler panics become generic errors without logging their contents. Shutdown cancels work and leaves unacknowledged work available for lease recovery.

## Lanes and concurrency

There is still exactly one worker process. Inside it, `jobs.Run` runs four claim loops ("lanes", `jobs.Lanes`), so sign-in mail never waits behind a slow job (card #320):

| Lane | Kinds | Order |
| --- | --- | --- |
| Mail | `identity.email`, then `activity.email` | sign-in codes first, then by due time |
| General (three lanes) | every kind, mail included, except `telegram.alert` | by due time |

Each lane claims one job at a time with the same fenced lease, so two lanes never hold the same job; a lane that fails stops the others, and shutdown returns only after every lane's handler has returned. Handlers of different jobs, including two jobs of the same kind, can now run at the same time. `media.video` is wrapped in `jobs.Serial`, so at most one video step runs at a time and worker memory stays where the single loop had it, under the 320 MiB soft limit. A due video step waits for that slot inside its claimed lane, so several queued video steps can hold general lanes for a while (never the mail lane).

The worker's database pool follows `DATABASE_MAX_OPEN_CONNS` when it is set. Unset, it is `jobs.PoolSize` (26): three connections per lane (claim or handler, a nested read, the heartbeat) plus one per maintenance loop and four for the Telegram bot. Setting the variable for the API also sets it for the worker, which shares the backend env file; keep it at 26 or more, or a lease heartbeat can wait for a connection and cancel its own job. The worker still uses a smaller value as given and logs a warning at start; it does not raise it.

Delivery is **at least once**. Ownership checks fence acknowledgement, renewal and failure updates. They cannot undo an external side effect that happened before a worker crashed. Handlers must use business/provider idempotency keys and honor cancellation; database effects must also use transactional business-state guards. Financial handlers use immutable attempts, provider evidence and reconciliation. A retry never supplies payment success.

The initial `system.ping` handler demonstrates queue execution without making an external call. Use the runtime CLI in local Compose:

```sh
docker compose exec api /app/boosterplus jobs enqueue-ping unique-test-key
docker compose exec api /app/boosterplus jobs failed
docker compose exec api /app/boosterplus jobs retry JOB_ID
```

`failed` prints at most 100 failed job IDs, kinds, attempts and safe error codes, without payloads. Retrying requires direct operator access to the CLI and its database credentials; retry only after checking the job's business effects. The authenticated admin task page now provides recent-factor, generation-checked retry with an atomic audit trail; see [operational administration](operations-design.md). CLI retries also advance the manual retry generation so stale browser requests cannot repeat them. There is no unauthenticated queue management API.


Current registrations include `system.ping`, `identity.email`, `activity.email`, `media.scan`, `availability.changed`, `availability.fanout`, `availability.email`, `news.publish`, `payments.invoice`, `payments.reconcile`, `payments.refund`, `payments.payout`, `payments.seller_obligation` and `payments.outgoing_reconcile`. Reconciliation continues while new checkout is paused. Outgoing transfers require their separate explicit activation and business approval. Scheduled article publication rechecks the exact revision, schedule generation and current author authority.

SQL38 stores per-attempt start/end/outcome with the claim/finish transaction. Attempt history excludes payloads, recipient addresses, lease tokens and raw errors. Retry generations distinguish separate attempts after explicit operator recovery; abandoned leases are recorded, not inferred successful. Existing pre-migration jobs have no fabricated historical timestamps. Authenticated admin history uses bounded pagination and live authorization at `/api/v1/admin/jobs/{id}/attempts`.
