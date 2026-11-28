# V1 admin editors and order sections

**PASS on build 19.** Headless Chromium 153.0.8010.12 used a fresh owner sign-in on unslop.localhost:5302. Viewports were 390 × 844 (touch emulation, DPR 2), 768 × 1024, 1024 × 768, and 1440 × 900 (DPR 2).

Nine orders had seven sections each at all four widths. The 252 combinations include Overview, Request, Quote, Fulfillment, Messages, Payment and Activity. The four other records at each width were booster pay, both submission agreements and the support thread, giving 268 distinct normal-mode views. The sweep inspected controls after keyboard activation of each closed disclosure, including nested ones. There was no document-width overflow and no visible editable field outside the phone conversation composer and triage controls in the 165 initial and expanded phone states retained by the combined run.

| Record | At 390 px | At 768, 1024 and 1440 px |
|---|---|---|
| Orders 3cd72184, 1b7f17f9, 60860a64, Payment | Opening the case shows “Case: Reply needed” and the larger-screen notice. The refund section respectively reports no pending proposal, a 12.00 USD wallet refund and an 8.00 USD wallet refund. Case reply, decision and proposal editors and submits are absent. | Opening the case and the refund proposal exposes the message, decision, source receipt, exact amount and proposal terms, with the corresponding submit controls. |
| Booster pay 5eed1405 | The notice and “Agreed pay USD 24.00” are visible. The pay editor is absent. | Enter on Change pay offer opens the form. Tab reaches New pay (USD). Work and pay terms, the reason and staff note are present. |
| Agreements e6aeee9b and 6008cc5b | Offer amounts, comparison, previous terms and decision history are readable. No offer editor or submit appears. | The editable fixture e6aeee9b offers the base-price and terms fields and Propose exact seller terms. The other fixture has previous offers only. |
| Order 76234dd1 Messages and support e8c451fd | Enter on Details & actions reveals enabled Set conversation status and Assign support staff. | Both controls also remain enabled. |

Three representative records were repeated under device reduced motion and the app preference at 390 and 1440 (12 additional route visits). The root reported the reduced setting in both modes. The sampled Agreed pay value retained the same coordinates, text and colour across a 220 ms sample.

**Nonblocking P3 on the pay facts card.** At all four widths the standalone Agreed pay amount USD 24.00 renders in body colour, rgb(238, 243, 236). The intended money colour is rgb(232, 201, 138). Its value remains correct and stable. See [pay facts at 768](facts/5eed1405-768.png), [phone pay facts](facts/5eed1405-390.png) and [rendered amounts and coordinates](facts/data.jsonl).

The source-bound 267-route check in the implementation evidence failed on build 18 (five routes) and passed on build 19. The independent observations above are from build 19. [Build 18 check](../../../../implementation/R16-B/checks/source/phone-lock-build18-host5302-attempt2.log) and [build 19 check](../../../../implementation/R16-B/checks/build19/phone-lock.log).

The first browser launch failed in the sandbox before navigation. The first completed sweep also blocked automatic conversation initialization and read receipts. Its Messages evidence is superseded by the focused run, which permitted both fixture operations and revisited all nine orders' Messages sections plus the support thread at all widths. That run recorded no page errors or other attempted network writes. No financial decision, case reply or conversation change was submitted.

[Sweep](attempt2/routes.jsonl) · [Focused recheck](focused/routes.jsonl) · [Amounts and keyboard sequence](facts/data.jsonl) · [Sandbox launch failure](attempt1.log) · [Requests blocked in the initial sweep](attempt2/unexpected-writes.jsonl)
