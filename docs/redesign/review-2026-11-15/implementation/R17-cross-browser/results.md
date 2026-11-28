# Supplemental browser checks on build 20

WebKit 26.6 reproduced W3 on the standalone admin support conversation at 1024 × 768. In both opening orders, opening staff triage and attachments left the assignment select over the centre of Image limits. The centre at (632, 630) received a trusted pointerdown on the select labelled “Assign support staff”. Image limits stayed closed. Fifteen of 35 sampled points on the target remained reachable. The result repeated after 400 ms and with the screenshot taken after the pointer event. [Initial hit grid](webkit-hit-isUEjP/observations.jsonl) · [Confirmed events](webkit-hit-QgHimq/events.jsonl) · [Repeated geometry](webkit-hit-QgHimq/observations.jsonl)

The replay signed in as the local owner on port 5302 and checked each rendered document against admin manifest `manifest-92538960.js`. It checked the direct admin review error, the booster-earnings and two refund records, the embedded order conversation, and the first standalone support record listed in the fixture. These results supplement the five reviewers’ separate whole-product verdicts.

| Local browser and viewport | Direct 503 and keyboard retry | Agreed pay and refunds | Order conversation | Standalone support |
| --- | --- | --- | --- | --- |
| WebKit 26.6, 390 × 844 | Pass | Pass | Pass, touch and keyboard | Pass, touch and keyboard |
| WebKit 26.6, 1024 × 768 | Pass | Pass | Pass, mouse and keyboard | Fail, pointer interception |
| Firefox 160.0.1, 390 × 844 | Pass | Pass | Pass, mouse and keyboard | Pass, mouse and keyboard |
| Firefox 160.0.1, 1024 × 768 | Pass | Pass | Pass, mouse and keyboard | Pass, mouse and keyboard |

At both widths each engine showed one contextual list link during the 503 and after pressing Enter on Try again. Both engines rendered agreed pay of USD 24.00 and refund headings of 12.00 USD and 8.00 USD, matching the respective fixture reads. Each amount used the champagne colour and tabular numerals. Sixteen consecutive frames retained the same text and geometry while each refund’s terms opened. The conversation passes exercised both opening orders, opened and closed Image limits, restored focus to Attach image after closing the attachment panel, and left the composer editable. [WebKit observations](webkit-2zWFdI/observations.jsonl) · [Firefox observations](firefox-TIIlzc/observations.jsonl) · [Firefox phone-width pointer and keyboard](firefox-eEWYPO/observations.jsonl)

Firefox’s desktop BiDi driver reported zero touch points in its 390 px context. Both coordinate and locator taps produced zero DOM input events, while the same position accepted a trusted mouse click. Firefox touch remains unverified. The initial short-timeout Firefox run and bundled-engine launch failures are preserved. Firefox also reported a blocked inline style in the driver output on some pages. The assertion covered the stated controls and values, and the source of that style was not established. The results come from local headless browsers and emulated sizes. [Input event trace](firefox-input-TMTKVp/input.json) · [Launch history](launches.md) · [Short-timeout Firefox attempt](firefox-E70ZtO/observations.jsonl)
