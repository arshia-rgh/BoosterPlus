# Admin actions and alerts

On build 19, Chromium 153.0.8010.12 rendered the admin fixture on `uxpro.localhost:5302`. A fresh owner session was used for each viewport or preference. Captures are Static tier (headless). The 390 × 844 run used touch emulation and DPR 3. The other viewports were 768 × 1024 and 1024 × 768 at DPR 1 and 1440 × 900 at DPR 2.

| Rendered result | 390 | 768 | 1024 | 1440 |
| --- | ---: | ---: | ---: | ---: |
| Listing Details, filled primary edit actions | 0 | 1 | 1 | 1 |
| Order Request & decisions, filled primary edit actions | 0 | 1 | 1 | 1 |
| Order Request with Cancel expanded | Phone read-only | 1 | 1 | 1 |
| Horizontal overflow in either record or alerts | 0 | 0 | 0 | 0 |

The listing editor's primary was **Save account listing**. It was disabled on initial load and enabled after an unsaved text edit. Add, Mark and Continue were secondary. The order's primary was **Prepare quote**. The destructive Reject and expanded Cancel actions kept the danger outline. At 768 and 1440, pressing Enter on Prepare quote opened Quote & agreement, and Continue to listing media opened Listing media. [Computed colours and names](attempt2/) · [Enabled save](keyboard1/enabled-save.png) · [Destinations](nav-pay1/observations.json)

An empty explanation brought up the field error. The initial multi-route probe sampled focus immediately after Enter and still saw the trigger. A separate check sampled the settled state and found focus on Customer-visible explanation. A valid local explanation opened the confirm with focus on the title, Tab focused Keep reviewing, and Escape returned focus to Reject request. The first screenshot caught the backdrop during entry. The settled screenshot shows the complete dialog and focus ring. [Initial observation](attempt2/reject-keyboard.json) · [Settled focus](keyboard1/results.json) · [Rendered dialog](keyboard1/dialog-settled.png)

All five dated phone cards kept the whole Last sent phrase through the time on one line. On a named card with a long reference the whole phrase moved to the next line. On the shorter unnamed cards it fit beside the reference. The range rectangles had one top coordinate per phrase and zero card overflow. [Five range measurements](attempt2/alert-lines.json) · [Named card](attempt2/alert-card-0.png) · [Unnamed card](attempt2/alert-card-3.png)

Both the device preference and Playora setting produced `data-motion="reduce"`, zero running animations and zero canvases in these three loaded admin views at 1440. The six WCAG-tagged axe scans at 390 and 1440 found zero automated violations. These scans cover the page states in the [evidence directory](attempt2/). On the separate booster-pay record, a GET returned an accepted agreement worth 2400 minor units. The rendered USD 24.00 retained its rectangle in two samples 650 ms apart at 390, 768 and 1440. [Pay measurements](nav-pay1/observations.json)

The first Chromium launch stopped before navigation when the sandbox denied its macOS bootstrap service. The authorized rerun completed. Loading the listing automatically requested a fixture video preview using POST. All keyboard tests stopped before submitting any business action. [Launch error](attempt1/harness-error.txt) · [Automatically issued requests](attempt2/runtime.json)
