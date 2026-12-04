# Local loopback load run

A small driver for running load against API processes on this machine. It is
**not** the isolated suite described in `../README.md`: there is no TLS origin,
no provider stub, no egress denial and no launcher. It exists so backend
changes can be compared before and after on a laptop.

## Safety

- `k6.js` refuses any target whose host is not exactly `127.0.0.1`, and also
  asks the suite's shared `isProductionHost` guard.
- The seed (`backend/internal/integration/load_seed_test.go`) refuses any
  database that is not on `127.0.0.1`, and refuses the shared test database on
  port 14000.
- Run the API with payments, payouts and suppliers disabled and SMTP pointed at
  a local Mailpit. Nothing here makes a purchase, invoice, mail or supplier call.

## What it does

`k6.js` talks to the API the way the storefront server does (proxy key and a
forwarded client address) in three arrival-rate scenarios:

| Scenario   | Share of `LT_LOCAL_RATE` | Requests                                                          |
| ---------- | ------------------------ | ----------------------------------------------------------------- |
| `browse`   | 1                        | games, figures, game, then shop, accounts or news pages           |
| `customer` | 1/4                      | session, overview, orders, wallet balance, notices, messages      |
| `writer`   | 1/20                     | estimate, custom order, order detail, new conversation, a message |

With more than one target it sends each journey to the next one in turn, which
stands in for a load balancer.

## Steps

1. Start a dedicated TiDB (not the shared test one) and Mailpit on loopback
   ports, create the `boosterplus` database and its two users, and run
   `boosterplus db migrate up --dir migration`.
2. Seed it and write the fixture file (stop any worker first, or it will take
   the sign-in mail jobs the seed needs):

   ```bash
   cd backend && LOAD_DATABASE_DSN=... AUTH_KEY=... PROXY_SHARED_KEY=... LOAD_FIXTURE_FILE=/path/fixtures.json \
     go test -count=1 -tags 'integration browsertest loadseed' -run '^TestLoadSeed$' ./internal/integration/
   ```

   `AUTH_KEY` and `PROXY_SHARED_KEY` must be the ones the API will run with.
   `LOAD_PRODUCTS`, `LOAD_LISTINGS`, `LOAD_ARTICLES` and `LOAD_CUSTOMERS` change the sizes.

3. Start one or more `cmd/server` processes on `127.0.0.1` ports and one `cmd/worker`.
4. Run a step:

   ```bash
   PROXY_SHARED_KEY=... LT_LOCAL_FIXTURES=/path/fixtures.json LT_LOCAL_RATE=60 LT_LOCAL_HOLD=40s \
     LT_LOCAL_TARGETS=http://127.0.0.1:18080,http://127.0.0.1:18081 k6 run local/k6.js
   ```

   `LT_LOCAL_DEBUG=1` prints each failing request. The summary lists p95 and p99 per endpoint.

## Limits

- Order creation is limited to 20 an hour per customer; with 300 seeded
  customers the `writer` scenario has room for about 6,000 orders an hour.
- The numbers describe this machine and a single-node TiDB, not production.
  Use them to compare two builds, not as capacity figures.
