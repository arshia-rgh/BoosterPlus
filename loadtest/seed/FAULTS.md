# Real worker failure and recovery fixtures

This is a future isolated-environment procedure. Authoring and static checking
did not stop services, create fixtures or run these requests.

`lifecycle-faults` measures four recovery paths: customer image retry, staff
image retry, staff job retry and staff notification-delivery retry. Preparation
uploads three valid PNGs and creates one real unread customer activity notice.
The actual workers exhaust the unchanged five-attempt policy while the isolated
scanner and SMTP sink are stopped. Both services are restarted and required
healthy before preparation returns. The measured run checks successful scans,
real Mailpit delivery, preserved failed history and rejection of duplicate
retries. This is a bounded correctness exercise, not a capacity result.

## Infrastructure prerequisites

- Use a fresh `lifecycle-faults` plan and namespace with no other fixture or load
  producer. Existing media and activity jobs must drain before injection.
- Run preparation on the **isolated SUT's Docker host**, using its explicit local
  Unix socket. Remote Docker endpoints and ambient contexts are refused. A
  separate generator can run measurement after preparation; k6 has no Docker
  access and performs only the application retry requests.
- Keep the real application worker running. Keep the real scanner and its
  already warmed signature volume. Do not change the worker retry count,
  backoff, clocks, scanner verdicts, database records or authentication rules.
- Apply the normal captured namespace labels to every resource, including the
  exact marker and Compose project `lt-MARKERHEX`. The two target Compose service
  names must be `scanner` and `mailpit`. Add
  `org.playora.loadtest.fault-target=scanner` to the scanner container and
  `org.playora.loadtest.fault-target=mailpit` to Mailpit. No other container may
  carry either target label.
- Both services need real Docker health checks and must be healthy initially.
  Their normal checks must verify the actual service. Stopped services are not
  replaced by mocks. Health is followed by actual successful worker processing
  during measurement.
- Mailpit must set `MP_DATABASE` to a file under a writable, captured, labelled
  namespace volume. Configure no SMTP relay. Keep the existing isolated TLS
  mail setup and network egress denial. The generic staging Compose file alone
  does not supply this persistent Mailpit volume or the fault opt-in labels;
  add them to the future dedicated load environment before capture.

## Future preparation and measurement

First complete ordinary environment setup and owner bootstrap in [README.md](README.md).
Use canonical absolute private directories (owner-only mode 0700); inventory
and journal files are owner-only mode 0600. `EXACT_MARKER` below means the
environment's existing full `loadtest-<16 hex digits>-v1` marker.

```sh
export LT_DOCKER_ENDPOINT=unix:///actual/local/docker/socket
node seed/namespace.mjs capture /absolute/private/namespace.json EXACT_MARKER

export LT_NAMESPACE_INVENTORY=/absolute/private/namespace.json
export LT_FAULT_JOURNAL=/absolute/private/fault-journal.json
export LT_ALLOW_ISOLATED_FAULTS=EXACT_MARKER
export LT_ALLOW_ISOLATED_WRITES=1
export LT_ALLOW_ISOLATED_PUBLICATION=1

node bin/lt plan --config /absolute/private/config.json --profile lifecycle-faults --out /absolute/private/plan.json
node bin/lt seed --config /absolute/private/config.json --phase data --plan /absolute/private/plan.json
node bin/lt run --config /absolute/private/config.json --profile lifecycle-faults
```

These are future commands, not authorization to run on production. The normal
guarded launcher, private CA, source-IP aliases, exact environment marker and
stub/network proofs remain mandatory. Only the marker opt-in is forwarded to
k6; Docker paths remain preparation/recovery inputs.

Preparation refuses an ambiguous job attribution or any extra producer. It has
a ten-minute real exhaustion deadline and a 150-request operational cap.
Measurement has a 100-request operational cap. The application retains its
300/hour operations bucket; a 429 fails the exercise. Use a fresh quiet epoch
instead of increasing or bypassing that limit. Each restored dependency must
complete in the first new attempt, within its bounded recovery wait.

Run within 20 hours of fixture failure and before each actual upload expiry;
uploads expire 24 hours after creation. Authentication can be refreshed through
the normal fixture refresh phase while all runners are stopped. The unread
notification subject must retain email updates and must not mark the notice
read before measurement. Do not reuse a consumed plan.

## Interrupted preparation

The controller records stop intent **before** each action, including uncertain
outcomes. A `finally` path restores every pending target even if another restore
fails. The journal preserves `pending` targets and `restore_failed` status for
inspection. It never deletes application data or containers.

If the preparation process exits unexpectedly, keep the same exact inventory,
journal, marker and local socket. With the exports above still set, run:

```sh
node seed/fault-restore.mjs EXACT_MARKER
```

This recovery command starts only the captured pending scanner/Mailpit
containers and waits for their actual healthy status. It cannot stop services.
Its exclusive lock rejects recovery while the original process is alive; a
lock from an exited local process can be reclaimed. Do not delete the lock to
override a running preparation.

A changed daemon/socket, container identity, label or inventory is refused.
Preserve the journal and inspect the isolated infrastructure rather than
substituting IDs or broadening the command. After an interrupted preparation,
restore services, preserve evidence, then discard that fixture epoch through
the normal captured-namespace procedure. Recovery does not resume or certify
partial fixture generation.
