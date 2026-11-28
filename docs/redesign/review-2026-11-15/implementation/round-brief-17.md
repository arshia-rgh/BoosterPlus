# Round 17 · complete final review

**Verified build 20.** At 22:45 Tehran on 23 November, the coordinator restarted fixtures 8100/8101 and the four app servers. The served manifests and stylesheets matched the files on disk byte for byte. Storefront and moments serve `manifest-b0f1b675.js`, admin `manifest-92538960.js`, and booster `manifest-0d19412d.js`. Both fixture health checks passed. The open customer case is on `3cd72184`, and `1b7f17f9` and `60860a64` carry closed histories.

Each of the five independent reviewers checks W1–W3 against [the original findings](round-16-fixes.md) and performs the [whole-product final pass](round-brief-11.md) from Part 2. Use the current route manifest and [route inventory](../routes.md), [register](../register.md), [owner answers](../owner-answers.md) and [environment guide](../environment.md). Keep the role skills and Ponytail. Record which routes, states and interactions actually ran on this candidate.

| Surface | Final pass |
| --- | --- |
| Storefront | Home and rank ladder, directory and game hub, boosting list and configurator, packages, shop and item, accounts and listing, news and article, How it works and sign-in. Exercise the visible phone rank controls. |
| Customer | Overview, preferences, wallet, order list and records, support and messages, selling and reviews. Use the qualifying moments fixture for payment and completion checks where the order is eligible. |
| Admin | Overview, rail and every module. Include record navigation, error recovery, phone read-only behavior and the conversation and financial records named in W1–W3. |
| Booster | Today, assignments and records, calendar, wallet, earnings and preferences. Verify the navigation between the work and financial views. |

Use 1440 × 900 at DPR 2, 1024 × 768, 768 × 1024 and 390 × 844. Check keyboard use, device and application reduced motion, money and status truth, and representative rich, slow, empty and error states. Combine the route sweep with inspection of rendered screens and the task-specific interactions. Keep paid amounts, controls, identities and order states tied to the fixture data. Motion evidence follows environment §9–10. Screenshots, accessibility-tree or automated accessibility scans, and emulated input should be identified as such. Physical-device and human assistive-technology checks require their own evidence.

Write `<reviewer>/review-round-17.md` with W1–W3 verdicts, whole-product coverage and evidence, new findings and disposition, and an explicit final AGREE or OBJECT. If a new product defect is confirmed, tell the coordinator promptly and preserve the original evidence. Keep prior build reports and failed attempts. Use local test identities and review origins throughout.
