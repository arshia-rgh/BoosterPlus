# Outside check

A small program in the owner's Cloudflare account that opens the site from outside every minute and writes to the owner's Telegram chat, private or a group, when it is down. It exists because a server that is down cannot report itself. The code is in `outside-check/`; it runs on Cloudflare's free plan and uses no package.

| It watches | Message after |
| --- | --- |
| `playoragames.com`, `admin.`, `pro.` and `media.` | two failures in a row, and again when the address is back, with the length |
| The sign of life of the server's monitor | 4 minutes without one, and again when it is back |
| What the server says about itself | 4 minutes in which it could not reach Telegram |
| The certificates on our server, once a day | less than 14 days left, or not readable for two days |

Each message is sent once. If Telegram does not take it, it is sent again the next minute.

It does not watch: the certificate Cloudflare shows visitors of `playoragames.com` (Cloudflare renews it), mail, or anything inside the server. That is the monitor's work (`OPERATIONS.md`).

## Set up

Only the owner does this. The bot's token, the chat id and the key are typed by the owner and never go into the repository, a card, a chat or a file.

You need Node.js 22.19 or newer, the Cloudflare account, and the bot token and chat id of the PLAYORA bot. Run everything in `production/outside-check` of a checkout of `main`.

1. Sign in to Cloudflare. A browser window opens.

   ```bash
   npx wrangler@4.177.0 login
   ```

2. Put the check into the account. The answer shows its address, `https://playora-outside-check.<your name>.workers.dev`. It runs from now on, but sends nothing without the token.

   ```bash
   npx wrangler@4.177.0 deploy
   ```

3. Make the key for the sign of life. It is shown once. The same key goes into the server's protected configuration in step 5.

   ```bash
   openssl rand -hex 32
   ```

4. Enter the three secrets. Each command asks for the value and does not show it.

   ```bash
   npx wrangler@4.177.0 secret put OUTSIDE_CHECK_KEY
   ```

   ```bash
   npx wrangler@4.177.0 secret put TELEGRAM_BOT_TOKEN
   ```

   ```bash
   npx wrangler@4.177.0 secret put TELEGRAM_CHAT_ID
   ```

   For a group this is its negative number, the minus sign included. The check only sends, so it does not need `TELEGRAM_OWNER_ID`. Everybody in the group reads its messages.

5. Give the server's monitor the address (`OUTSIDE_CHECK_URL`) and the key (`OUTSIDE_CHECK_KEY`). This is part of a release and needs its own approval. The silent-monitor message can only come after the first sign of life has arrived.

### Test it after the setup

This uses a test address and does not touch the site.

1. Add an address that does not answer:

   ```bash
   npx wrangler@4.177.0 deploy --var TEST_URL:https://outside-check-test.invalid/
   ```

   Within about three minutes one message says "Problem: test address down".
2. Change it to one that answers:

   ```bash
   npx wrangler@4.177.0 deploy --var TEST_URL:https://example.com/
   ```

   Within about three minutes one message says "Solved after about … min: test address down".
3. Remove the test address:

   ```bash
   npx wrangler@4.177.0 deploy
   ```

A new or changed schedule can take up to 15 minutes to start.

The test does not cover the certificates. If they cannot be read, a message says so after two days.

If a message shows `playoragames.com: error 403` while the site opens in a browser, Cloudflare itself refuses the check. Look at **Security > Events** for the rule that did it. Make an exception only for requests that match all three: method `GET`, path exactly `/games`, user agent `PLAYORA-outside-check/1`. Never by user agent alone: the name is public, and anyone could use it to pass the rule on every page. Bot Fight Mode has no exceptions; it must be off for this check to work.

When everything works, sign out, so that no other program on the computer can change the check:

```bash
npx wrangler@4.177.0 logout
```

Do the same after every later change. Each one starts with `login` again.

## During a release

A release takes the site offline for a minute or two, which is long enough for a message. The server says so itself (card #267): its sign of life carries a time until which the outside check holds back "down" and "silent" messages. One pause lasts at most an hour, however often the server extends it, and the next one can start 10 minutes later. **Until the server sends a sign of life, pause the check by hand before a release** (below). An address that is still down when the time is over is then reported, with the time since which it has been down.

## Pause it by hand

In the Cloudflare dashboard open **Workers & Pages > playora-outside-check > Settings > Triggers > Cron Triggers** and delete the schedule. It can take up to 15 minutes to stop. Nothing is checked until it is started again, so write down that it is off. If the server sends signs of life, it reports after a while that the outside check has stopped; that is right. To start it again:

```bash
npx wrangler@4.177.0 deploy
```

## Change the token or the key

- **Bot token:** make a new one in Telegram's BotFather, which ends the old one, then run `secret put TELEGRAM_BOT_TOKEN` again. Change it on the server too: the bot and the monitor use the same one. Messages wait until the new token is entered.
- **Chat:** run `secret put TELEGRAM_CHAT_ID` with the new number. The log line "The Telegram group has a new number" asks for the same (`docs/telegram-bot.md`, "In a group"); until then the messages still arrive.
- **Key:** run `secret put OUTSIDE_CHECK_KEY` with a new value and change `OUTSIDE_CHECK_KEY` on the server within 4 minutes, or a silent-monitor message arrives. The next sign of life ends it.

## Remove it

```bash
npx wrangler@4.177.0 delete
```

This removes the program, its secrets and its memory. Take `OUTSIDE_CHECK_URL` and `OUTSIDE_CHECK_KEY` out of the server's configuration as well.

## When a message arrives

| Problem | First look |
| --- | --- |
| all sites down | The server at the hosting provider: is it running, does its network work? Then the gateway. |
| admin down, another address, or … sites down | `error 502` or `error 503`: the gateway runs but the application does not. `error 52x`, only on `playoragames.com`: Cloudflare does not reach the server. `no answer`: network, DNS or certificate. `unexpected answer`: something else than our web server answered. `error 403`, only on `playoragames.com`: Cloudflare refuses the check, see "Test it after the setup". |
| server monitor silent | `systemctl list-timers playora-monitor.timer`, the clock of the server, and whether the server reaches the check's address. A clock more than 2 minutes wrong is refused. |
| server cannot reach Telegram | The monitor's log on the server names the waiting alerts: `ssh playora 'sudo journalctl -u playora-monitor.service -n 20 --no-pager'`. The admin site does not show all of them. Then the server's network and whether the bot token is still valid. |
| certificate ends in … days, ends within a day, or ended | The gateway's log: why did the renewal fail? |
| certificate date unknown | The gateway must still accept TLS 1.2. Open the address in a browser and look at the certificate there. |

## If strangers use up the free requests

The address of the check is not a secret: its name is in this repository, and account names under `workers.dev` can be found. A stranger gets nothing but an empty 403, and the free plan never sends a bill. But more than 100,000 requests in a day use up the plan: Cloudflare then answers `error 1027` until midnight UTC (03:30 in Tehran), the server's signs of life are refused, and the check may stop. The server reports that the outside check has stopped. **Workers & Pages > playora-outside-check > Metrics** shows the requests.

The limit counts for the whole Cloudflare account, so nothing helps before it starts again. A new address makes it harder to repeat, though a name can still be found:

1. Remove the old check (see "Remove it").
2. Set up again from step 2 with a name that is hard to guess: add `--name <new name>` to every `deploy`, `secret put` and `delete`, now and later. Without it, `deploy` makes a second check under the old name that sends nothing. Write the new name down where you keep passwords, and leave `wrangler.jsonc` as it is.
3. Change `OUTSIDE_CHECK_URL` and `OUTSIDE_CHECK_KEY` on the server.

## What it knows

It asks for four public pages without a cookie or a sign-in and throws the pages away. It stores only the state of each address, times and messages that are waiting. Its own address accepts one thing: a message of at most 256 bytes, signed with the key, not older than 2 minutes and newer than the last one. Everything else gets an empty 403. Its log holds only failed deliveries, without the token.

If Cloudflare or this program itself stops, no message comes. The answer to a sign of life carries the time of the last round, so the server's monitor can notice that.
