# Correcting the refund, fee and review texts of live shop products

Cards #171 (plan) and #1003 (command). The owner approved building the command on
24 December 2026. **Running it on production needs a separate yes from the owner,
after the release, to the exact list the report prints.**

## What is wrong

On 24 December 2026 all 139 public Mobile Legends products still carried the refund
and fee texts from before refunds moved to the USD wallet (WALLET221). They promise a
refund in the original crypto asset. 134 of them have no review text. Saving a new
default does not change a product that is already published.

## What the command does

```text
boosterplus shop update-terms --game mobile-legends --operator <reference> [--execute --ids <id,id,...>]
```

- Without `--execute` it only prints a report. It changes no product.
- It looks at published and paused products of the game that have a supplier.
- It replaces only `refund_terms`, `fees` and `review_terms`, and only where the exact
  old default or an empty field stands. The new texts are the approved shop defaults in
  `backend/internal/resale/agreement_defaults.go`. Any other wording is listed under
  `other` and left alone.
- It makes the same replacement in the saved draft. Other draft edits stay unpublished.
- Each product is one transaction: a new publication with the same supplier source and
  price evidence, the price-check record (with any purchase hold) moved to it, one
  history entry and one audit entry (`shop_product_terms_updated`).
- Accepted orders are not touched. They keep their own copy of the terms.
- It queues no job, email or notification.
- Not changed: price, title, delivery and cancellation texts, the switch for customer
  reviews, archived products, drafts that were never published.

## The report

| Field | Meaning |
| --- | --- |
| `templates` | Products the automation copies new products from |
| `change` | Products to change, templates first. `publish` and `draft` name the fields |
| `other` | Products with other wording in a field (`draft.` = in the saved draft). Staff decide. Their other fields are still corrected if they are also in `change` |
| `skipped` | In a report: what a run would skip now. In a run: what it did skip. `open_quote_or_changed` = a customer has an open price quote (2 minutes), or the product changed meanwhile. `publication_rules` = the publication does not pass today's rules or no longer fits its supplier source. Waiting does not help; staff must open it |
| `changed` | Products this run changed |
| `unsupported` | Own-stock products without the approved texts. The command does not change them |
| `unmatched` | Requested IDs that are no published or paused product of this game, for example archived since the report |
| `stopped` | A template was skipped, so the run stopped before the products after it |

## Steps for the release session

Run it only after the release that contains this command is live and verified. Use the
live release's `api` image and environment, as for `shop retire-provider`
([record](shop-identity-single-submission-2026-10-30.md)). Keep every output with the
release evidence. The output has product titles and IDs, no customer or supplier data.

1. **Report.** Run without `--execute`. On 24 December the public shop had 139 products
   to change. Paused products are not public, so the number can be higher.
2. **Stop if something is unexpected**: anything under `other`, `unsupported` or
   `publication_rules`, or an empty `templates` list. Show it to the owner first.
3. **Ask the owner**, with the number of products, the template titles and the three new
   texts. Do nothing until the owner says yes to that list.
4. **Run** with `--execute --ids` and exactly the IDs under `change` from the approved
   report. Templates are changed first. The command refuses a list that leaves out a
   template that still has old text.
   The operator reference is at most 71 characters.
5. **If `stopped` is true**, a template was skipped. Nothing after it was changed. If its
   reason is `open_quote_or_changed`, wait 3 minutes and run the same command again. If
   it is `publication_rules`, stop: staff must open the template first.
6. **Run the same command again** after 3 minutes for the products skipped with
   `open_quote_or_changed`. Finished products are not changed a second time. Products
   under `unmatched` need no run; note them in the release record.
7. **Final report** without `--execute`: `change` must be empty. A product that the
   automation created from an old template between steps 1 and 4 shows up here. It is not
   on the approved list, so ask the owner before adding it.
8. **Check the public shop**, all pages of
   `/api/v1/games/mobile-legends/shop` (pass each answer's `next` value as `?after=`
   until it is empty): the number of products is the same, every product has the new
   refund and fee texts and a review text, prices are unchanged except for normal price
   checks, and the products that were available before still are.
9. Record the counts, the operator reference and the owner's words in the release record.

Stopping halfway is safe: each product is either finished or untouched. If the command
ends with an error, the report it prints lists under `changed` what was finished; run
the report again before going on.

There is no undo command. Old publications are kept, but a mistake is corrected
forward, by staff in the shop editor or by a later command.
