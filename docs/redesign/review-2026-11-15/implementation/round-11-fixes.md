# Round 11 fixes (the final pass)

Sources: `design-taste-frontend/`, `unslop/`, `impeccable/` and `ui-ux-pro-max/review-round-11.md`. All four end **OBJECT**; threejs is still writing. In part 1, H2, H3 and the coin turn pass for every reviewer. H1 passes the create and edit controls, but taste found two decision forms still live (J2).

Blocking items are J1–J7. The P3 items (K1–K8) don't block, but go into the same build because they are cheap and make the product read as one system. Read the reviews for repros and screenshots.

## Blocking

| # | Prio | Item | Fix | Found by |
|---|---|---|---|---|
| J1 | **P1** | **A paid boost can claim "We're choosing your booster" while the booster is working.** `/api/v1/fulfillment/:id` carried malformed optional fields (fixture filler: `service_name: "Ready"`, a `rank_route` end with `units` in place of `units_display`). The customer work schema rejects the whole read, `work` stays null, and `orderClarity` falls through to "no work yet". That is a false order state on the customer's own order. | **Client:**<ol><li>In every work and earnings schema, make the optional H3 fields tolerant (`.optional().catch(undefined)`), so a bad optional field is dropped, not fatal.</li><li>When a paid boost's work read fails (parse or network), never render "choosing your booster". Keep the last good work, or show a neutral "Progress can't load right now · Refresh".</li><li>Add a test with a malformed optional field.</li></ol>**Fixture:** the parent has fixed the customer read to derive both fields like the backend. It takes effect when 8100/8101 restart before round 12. | impeccable |
| J2 | P2 | **H1: two decision forms are still live on phones.**<ul><li>The submission review (`/admin/submissions/:id?section=overview`) has a reason textarea, plus Request information, Reject, Approve review pending terms and Prepare sale proposal.</li><li>The audit recovery decisions (`/admin?view=audit`) have five "Resolve recovery" forms, each with a decision choice and a checkbox.</li></ul> | Below 768, both get the notice card and a read-only summary (status, and the reason if one was given), with no decision control, textarea or checkbox.<br>Add Approve, Reject, Resolve, Request, Prepare, Accept, Decline, Suspend and Grant to `check-admin-phone-lock.mjs`. It must pass on every route, and fail on build 13. | taste (impeccable note) |
| J3 | P2 | **`/admin/alerts` scrolls sideways at 390** (455 against 390 px). The table is still a label/value stack, with the full 36-character customer UUID in mono. Statuses read in lower case. | Give the alerts `DataTable` a `card`: title, status pill, customer as `IdentityRef` (name first, 8-character ref, tooltip and copy), last sent. Capitalise the status labels. | taste, unslop, impeccable, uxpro |
| J4 | P2 | **`/admin/finance` jumps on load**: CLS 0.29–0.46 at every width. The other view's sections are painted, then collapse, and the rows push in. | Paint the selected view from the start, with a row skeleton of the final height; same structure on the server and the client. Acceptance: cold-load CLS ≤ 0.01 at four widths. | taste, unslop, uxpro, impeccable |
| J5 | P2 | **The customer order record jumps on load**, a regression from round 8's 0:<ul><li>"Latest update" is inserted above the ladder and steps about 13 ms after first paint, pushing them, the tabs and "Amount due" down 116–145 px (CLS 0.03–0.20 on `…0003`, `…0007`, `…0009`, `…0010`);</li><li>at 390 the h1 swaps from "Order details" to a long H3 title that wraps (CLS 0.06 on `…0004`).</li></ul> | Render "Latest update" in the same pass as the card, from the record's data, or reserve its slot with a fixed-height skeleton.<br>Render the real title on the server from the loader's order summary, so there is no placeholder title, or reserve two lines at phone widths.<br>Acceptance: cold-load CLS ≤ 0.01 on `…0003`, `…0004`, `…0007`, `…0009` and `…0010` at 390, 768, 1024 and 1440. | uxpro, taste (P2-3, P3-1), impeccable |
| J6 | P2 | **The shop item price is white** on `/games/mobile-legends/shop/:id`; its card, the package and the account detail are champagne. | Use the same money class and token as the package and account summaries. | impeccable |
| J7 | P2 | **A finished order asks for a review that already exists**, and "Withdraw my review" is a jade primary (`…0007/progress`). | When a review exists, the status card's action is "See your review" (secondary), or none; "Leave a review" shows only when there is none.<br>In the review section, "Edit and resubmit" is the one primary (or secondary). "Withdraw my review" is secondary with danger text, behind the confirm dialog. | unslop, taste (P3-3), uxpro (N-3) |

## Not blocking, same build

| # | Item | Fix | Found by |
|---|---|---|---|
| K1 | Long order titles start lines with "·" on phones (h1, list, "Pay for" rows, admin phone cards). | Run order titles through the same `joinSeparators` as account titles. | unslop, impeccable, uxpro |
| K2 | Admin order cards on phones show the kind, not the product title. | Use `productName` (title first) in the card's second line. | impeccable, uxpro |
| K3 | The admin record title still reads "Order 208636ff". | Use `title` where the admin order read has it, keeping the ref in the meta line. | uxpro N-5 |
| K4 | Admin catalog, shop and order record shift on load (CLS 0.05–0.24). | Reserve each list's or bar's space with its skeleton. | all four |
| K5 | The customer shop delivery record shifts at 768 (0.068). | As J5. | impeccable, uxpro |
| K6 | The customer record tabs wrap to two rows on phones. | Make them one scrolling row, as G5 did for staff. | impeccable |
| K7 | The shop delivery section has three jade primaries, plus status tiles in lower case repeating the pill. | Make the two section buttons secondary; drop or capitalise the tiles. | impeccable, uxpro N-4 |
| K8 | Long titles at 390 take three lines at 32 px. | Your call: a phone step to the next type token down. | uxpro N-2 |

## For the owner, not in this build

- **Booster surfaces call fixed packages "Custom rank boost"** (impeccable P3-7, taste note 1). `service_name` is the catalog service's name, exactly as `backend-fields.md` defines it, so a booster may read a fixed-scope package as negotiable. The clean fix is the order's `title` in the assignment payload, which is a backend change. Recorded for the owner's final report.

## For A

- uxpro N-7: the coin turn measures 366–367 ms, inside "360 ms plus a frame" only at 120 Hz. A stricter cap would remove the doubt. Your call, together with the redraw fix already in source.
