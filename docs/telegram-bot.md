# The owner's Telegram bot

One chat with a bot: a private one with the owner, or a group (#1173). The site sends alerts there, and the owner can ask it things. In a group everybody reads the alerts and the answers, but only the owner can ask and mute. It is off until `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` both exist; a group also needs `TELEGRAM_OWNER_ID`. It can read and send; it cannot change money, orders, accounts or settings. Only muting alerts changes something.

Card #1152 is the base. #1153 added the business alerts, #1154 the numbers. #267 (the server's own monitor) and #1155 (the check from outside) send to the same chat without the application, so they still work when the site is down.

## First: can the server reach Telegram? (the release manager)

Nobody has checked this yet, and some networks block Telegram. Do it before the owner creates the bot. It needs no token. Both commands only read; run them on the server.

1. From the server itself. Any three-digit answer except `000` is good (Telegram normally sends `302`):

   ```bash
   curl -sS -m 10 -o /dev/null -w '%{http_code}\n' https://api.telegram.org/
   ```

2. From inside the worker's network. The worker's image has no shell, so the gateway image that is already on the server is borrowed for one command:

   ```bash
   W=$(docker ps -q -f label=com.docker.compose.service=worker) && G=$(docker inspect -f '{{.Config.Image}}' $(docker ps -q -f label=com.docker.compose.service=gateway)) && docker run --rm --pull never --read-only --cap-drop ALL --network "container:$W" --entrypoint wget "$G" -S -T 10 -O /dev/null https://api.telegram.org/
   ```

   A line that starts with `HTTP/` is good. A timeout, "bad address" or "connection refused" is not. If `W` or `G` names more than one container (a second stack on the server), take the one of the live project.

This proves the name lookup and the route. `/test` in the last step proves the worker itself, Telegram's certificate included.

**If either fails, stop here and tell the owner.** The site is not affected. The bot can go through a relay: a server of ours that passes requests on to `api.telegram.org`. Its address goes into `TELEGRAM_API_URL` (https only, no user name or password in it). Whoever runs the relay can read the token and every message, so never use a public one. The token is part of the request address: the relay must not write request addresses to any log and must not redirect. Repeat both checks with the relay's address.

## Switch it on (the owner, about five minutes)

The bot token is a password: whoever has it can read what people write to the bot and send messages as the bot. Never paste it into a chat, a card or a message to an agent. Nobody but you needs to see it.

1. In Telegram, open a chat with **@BotFather** (it has the blue check mark). Send `/newbot`, choose a name and a user name ending in `bot`. BotFather answers with the token.
2. **Alerts in a private chat:** open the chat with your new bot and press **Start**. It does not answer yet.

   **Alerts in a group:** add the bot to the group as an ordinary member, not as an administrator. Everybody in the group, also people who join later, can read what the bot writes: amounts, orders, how many customers and sales there are, what is wrong with the site. Only add people who may know that. Read "In a group" below first.
3. Then, in BotFather, send `/setjoingroups`, choose the bot and choose **Disable**, so nobody can add it to another group. For a group this must come after step 2; if the bot is already disabled, enable it first.
4. On your computer, open a terminal, sign in to the server and run the helper. The release manager has put it there (see below) and tells you when:

   ```bash
   ssh -t playora python3 /srv/playora/telegram_setup.py /srv/playora/telegram.env
   ```

   With a relay, its address is one more word at the end of the command. Paste the token when it asks. Nothing appears while you paste. The helper then shows a short code and what to send: the code itself in the private chat, or `/start@your_bot` and the code in the group. Send it yourself, then press Enter. The helper names who sent the code and in which chat; type `yes` only if that is you and the right chat. So it does not matter if somebody else found the bot, or if a member of the group was faster than you. The helper stores the token, the chat and for a group your own number in a file that only the server's operator account can read, and shows neither.
5. Delete BotFather's message with the token.
6. Tell the release manager that `/srv/playora/telegram.env` is ready. The settings start working with a release or a restart that you approve.
7. When it is on, send `/test`. The bot answers "Test alert: it works".

### In a group

- **Keep the group closed:** private, without a public name. Only you add people, and do not pass on an invite link. Whoever joins reads the numbers.
- **Commands:** choose them from the menu, or write the bot's name behind them: `/stats@your_bot`. A bot in a group receives only what is addressed to it, a command without a name only if it was the last bot that wrote there. That is Telegram's privacy mode; leave it on.
- **Only you:** commands and buttons of other people do nothing, also when they are administrators. The command menu shows only for you. In your private chat with the bot it does not answer.
- **Not anonymous:** if you are an administrator who writes in the name of the group ("Remain anonymous"), Telegram hides your number and the bot ignores you. Turn that right off for yourself.
- **The group's number can change.** Telegram turns a small group into a supergroup when an administrator uses something only those have, and gives it a new number. The bot, the monitor and the outside check then follow by themselves, and no alert is lost: Telegram tells them the new number when they use the old one. Buttons on messages from before the change may do nothing; send the command instead. Each writes a line to its log, "The Telegram group has a new number" or "telegram group has a new number: change TELEGRAM_CHAT_ID". How long Telegram goes on doing that is not documented, so put the new number into the settings of all three soon. The log does not show it. To read it, follow "Change or revoke the token" below: the helper then stores the new number with the new token. To avoid it, let the group become a supergroup before you run the helper. Its number then starts with `-100`.
- **Leaving:** if the bot is removed from the group, it cannot send, as when Telegram is down (below). Another group needs a new number in all three settings.

## For the release manager

- Switch the bot on only with a release that also has the alerts of #1153. `/start` promises them.
- Before step 4, copy `production/deploy/telegram_setup.py` from the released commit to `/srv/playora/telegram_setup.py` and compare its SHA-256 with the commit's. A release does not bring it. It is one file, needs only Python, and contacts only Telegram, or the relay it is given. Remove it when the bot is on.
- Never print, copy or open the file in a session. Join it to the new release's protected backend file without showing it, then check only that each name is there once:

  ```bash
  cat /srv/playora/telegram.env >> "$NEW_BACKEND_ENV" && grep -c -E '^TELEGRAM_(BOT_TOKEN|CHAT_ID|OWNER_ID)=.' "$NEW_BACKEND_ENV"
  ```

  The answer must be `2`, with a group `3`. A group without `TELEGRAM_OWNER_ID` stops the API and the worker at start. A file that already has the names (empty ones from `backend.example`, or an older pair) must lose those lines first; the configuration check refuses duplicates.
- When the bot answers `/test`, delete `/srv/playora/telegram.env`, so that the token is not lying on the server twice. If the monitor (#267) takes its settings from it, do that first.
- The API and the worker read the same file and both need the settings: the API queues most alerts, the worker sends them. Restart both together, and when you turn the bot on, stop the old worker before the new API starts: a worker without the settings clears waiting alerts. One setting without the other stops both processes at start.
- There is no incoming address and no webhook. Never set a webhook for this bot: Telegram then refuses to hand the worker any message.
- Migration `000072` builds an index on `wallet_entries`. Plan for it (index builds were slow in CREDIT263).
- Turning it on sends nothing about old events, except yesterday's summary when it is after 09:00 Tehran. Turning it off: empty the token and the chat and restart; an owner's number that stays does nothing. Alerts that were still waiting are dropped within a minute.

## Change or revoke the token

If the token may have been seen by anyone: in BotFather send `/revoke` and choose the bot. The old token stops at once and the site's bot goes silent; the site itself is not affected. Delete `/srv/playora/telegram.env` if it is still there and repeat steps 4 to 7 with the new token. The helper also removes a webhook that a thief of the old token may have set. If the server's monitor (#267) or the outside check (#1155) uses the same bot, it needs the new token too.

Run the helper only with a token that the live worker does not use yet. Both would read the same messages, and the worker could take the code first.

## How it behaves

- **One chat, one person.** Messages and button presses from anyone else, from other chats and from anonymous senders are ignored without an answer or a log line. In a group, the owner's text that is no command is ignored too.
- **A group takes 20 messages a minute.** The bot waits three seconds after sending there. More than three alerts that came in meanwhile become one message. If Telegram still asks for a break, the alerts wait and are sent later.
- **Alerts** are stored in the same database transaction as the event, as a `telegram.alert` job. A rolled-back event sends nothing. The same event is stored once.
- **Never in the way.** Sending and reading run in loops of their own in the worker, not in a job lane. A send has 10 seconds.
- **Telegram down or limiting:** 20 tries over about three hours, with growing waits of at most 17 minutes, and not before the time Telegram asks for (at most an hour; a restart of the worker forgets it). After that the job is failed. It shows as "Telegram alert" on the admin's Jobs page, where it can be retried, and the server's monitor reports failed jobs until none is left. While Telegram asks for more than two minutes of silence, the monitor may also report late jobs.
- **Clear many failed alerts** once Telegram works again. This sends them all, more than three together as one message. Run it on the server and repeat it until it prints nothing (it looks at the 100 oldest failed jobs of every kind; if those are all of other kinds, deal with them first):

  ```bash
  A=$(docker ps -q -f label=com.docker.compose.service=api) && docker exec "$A" /app/boosterplus jobs failed | awk '$2 == "telegram.alert" {print $1}' | while read -r id; do docker exec "$A" /app/boosterplus jobs retry "$id" </dev/null && echo "$id"; done
  ```

- **One bad alert** (Telegram refuses its text or button) is retried alone and never holds back the others.
- **Copies:** if a send times out after Telegram took it, the alert is sent again, so a rare second copy is possible. Summaries (`Once`) prefer the opposite: they are never sent twice, and one may be lost.
- **Many at once:** more than three waiting alerts become one message. Urgent ones form their own.
- **Muted** (`/mute`) or switched-off kinds are dropped, not kept for later. "Problem" alerts are never muted.
- **Command menu:** the worker fills it at start, for the owner only. It lists the commands that exist; nothing has to be set in BotFather.
- **During a release** two workers may ask Telegram for messages at the same moment. Telegram answers one with 409; it waits five seconds and tries again. The log shows `telegram call failed` with the method and code only.
- **Text** is English, times are Tehran time.

## The business alerts (card #1153)

`/alerts` lists them with a button for each. All are on at the start. The messages hold amounts, catalog names, short references and a link to the admin page, never a name, an email address, a game ID, chat text, a wallet address or a provider's payment ID.

Queued with the event (`backend/internal/ownerevents`, called inside its transaction): top-ups, new customers, new orders, paid and completed orders, quote requests, payment reviews, refunds by the payment provider, withdrawals, accounts for sale, cases. An alert stores ids only. Its facts are read when it is sent (`backend/internal/businessalerts`), so something that was dealt with in the meantime is not reported.

Found by a check in the worker, once a minute, because time passed or many places can cause it. It only reads, and takes no lock a payment needs:

| Alert | When |
| --- | --- |
| Failed deliveries | The supplier did not deliver. "Delivery unclear": the outcome is unknown for 5 minutes, or the proof does not match; do not deliver by hand before the supplier confirms. Not after staff took over, and not for a status check that failed after the supplier accepted the order. |
| Late deliveries | A paid shop order is past its longest promised time; instant delivery is reported after 30 minutes, with the time since it was paid. Also when staff took it over and left it. One for each order, none after a failed or unclear one. |
| Pay approvals | Booster or seller pay that only the owner can approve and that is due, with the amount that an approval pays now. |
| Chats waiting | A customer's message without an answer for 15 minutes. One for each wait. |
| Payment reviews | Also a payment request that the provider has not confirmed for 30 minutes. |

While alerts are muted, or a kind is off, its alerts are dropped for good, as everywhere. An order that was reported as failed or unclear in that time gets no late alert afterwards either. `/todo` and the admin's overview count it, and Shop deliveries, tab "Needs attention", lists it.

What already waits at the first check, or after the check was away for more than a day, is remembered and not reported. The admin's lists show it.

"Staff test." stands before an alert from a customer account whose verified email is also that of an active admin account.

Not reported: an order whose supplier charged more than allowed (it is reported when it is late), new evidence from a supplier after staff resolved the order (#1160), appeals, and changed or declined quotes.

## The numbers (card #1154)

`/stats`, `/todo`, `/money` and `/health` answer with counts and amounts only, never a person. `backend/internal/ownernumbers` writes the messages; the counting is the code behind the admin's overview, reports and finance pages, so both show the same.

- **Days are Tehran days.** A period that is not over is compared with the one before up to the same time.
- **Paid orders** are confirmed payments, in the period in which they were paid. A later refund does not remove one; it counts under refunds on the day the money went back. Cash and granted spending credit are shown apart. **Top-ups** are money that arrived in wallets, without granted credit. Do not add the two: orders are paid from wallets.
- **Staff who also have a customer account are counted** like every other customer, as in the admin.
- **An old order paid in EUR or GBP** (possible before 22 October 2026) is in no USD amount and gets a line of its own.
- **`/todo`** adds up those counts of the admin's overview that need staff, with the same names and numbers. As there, a few hold records that are not due yet: agreed booster pay for work in progress, seller payouts before their date, and chats in which the customer has to answer. Shop deliveries needing attention are those that the business alerts find as failed, unclear or late, each order once, also after the alert was sent or dropped. Deliveries that wait for approval are not among them (#1165).
- **`/health`** judges the same values by the same limits as the server's monitor (`production/deploy/monitor.py`); a test in `production/deploy/test_monitor.py` compares them. Payment reviews are in `/todo`. With payouts of an unknown result, its button opens Refunds instead of Jobs. Not shown: the site's version (#245), the last backup (#267 reports it) and visits (#143).
- **Summaries:** every day at 09:00 for the day before, on Saturday also for the week before. The queue keeps one for each day, so a restart sends no second one. If the worker is down at 09:00, it is sent later the same day; after midnight that day has none. On the day the bot is switched on after 09:00, yesterday's summary comes at once, on a Saturday the week's too. While alerts are muted, no summary is sent, also not later.
- **Many waiting pays:** the amount is added up for at most 50; above that the line says `50+`. With more than 1,000 candidates `/money` answers that the numbers did not load.

## Add an alert or a command

`backend/internal/telegram` has everything: `Queue` inside the event's transaction, `Bot.Alert` and `Bot.Command` in one `Register` function called from `backend/cmd/worker/main.go`, `Bot.Every` for repeated work. `Queue` data holds references and amounts, never personal data. A malformed or too large alert is skipped with a log line and never fails the event, so the test of every place that queues one uses its longest id and checks that `telegram.Skipped()` did not grow. `Render` has 5 seconds. Tests use `telegramtest`, a fake Telegram server; no test may contact the real one.
