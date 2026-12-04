# Round 36 brief · build 39

28 November 2026. A short round. Build 39 is build 38 plus fixes from the build-38 server run. That run used the real backend in the isolated qualification area.

It found four product defects, now fixed, each with a regression. Everything else was tests outdated by the redesign, now updated.

Records: `R28-B-build39.md`, and `R28-B/e2e/changes.md` under "Build 38 server run triage" and the rerun sections after it.

## Build

The review servers were restarted on build 39 and verified.

| Server | Manifest | Root CSS |
|---|---|---|
| 5301 storefront (8100), 5304 moments (8101) | `manifest-432be9ab` | `root-Bf1fyo_a` (unchanged) |
| 5302 admin | `manifest-bab9e71e` | `root-D3nbonhS` (unchanged) |
| 5303 booster | `manifest-4a990c14` | `root-C7oQplLL` (unchanged, same manifest) |

## Part 1 · Re-checks

1. **Account delivery links** (customer `/orders/{id}/delivery` on an account purchase):
   - "View account access in chat" and "Ask about account access" open `/orders/{id}/messages?channel=support`, and the chat shows.
   - The Help and Payment links use the section paths.
   - Before, these links left the buyer on Delivery.
   - Staff record links are unchanged (`?section=…`).
2. **Messages audience toggle (admin order, Messages section).**
   - In the record's section nav, only the section tab has `aria-current="page"`.
   - The shown audience ("Private support" or "Shared chat") is `aria-current="true"`.
   - It looks the same as before.
3. **Payment focus.**
   - Accepting a quote, or reserving in the shop or supplier checkout, lands on `/orders/{id}/payment`, with the Payment heading focused.
   - Check it with the keyboard and a screen-reader name.
4. **"Accepted agreement."**
   - When the disclosure is open on a customer order, there is exactly one region named "Accepted agreement", and axe `landmark-unique` is clean.
   - The h2 is still there.
5. **Shop delivery "Open messages"** sends customers to `/orders/{id}/messages`.

If the review data can't reach one of these, check it in source and say so.

## Part 2 · Smoke

Short:
- money unchanged and champagne;
- jade-on-state 0;
- AF2 and the moments unchanged;
- D7 tables pass;
- the section sweep is clean;
- CLS 0 on the changed routes;
- no font weight above 600.

## Known, don't fail

Everything recorded in rounds 28–35. One addition: customer notice links read "New support reply , unread …", with a space before the comma. It's cosmetic and recorded as a follow-up.

## Where to write

Write `<your folder>/review-round-36.md`, ending AGREE or OBJECT, then message the coordinator. Read-only, and no GPU.
