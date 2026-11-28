# Local browser launch attempts

These attempts belong to the supplemental Firefox and WebKit check on build 20.

| Attempt | Outcome before product measurements |
| --- | --- |
| firefox-ebL1Th | The sandboxed Playwright Firefox exited on SIGABRT during launch. |
| webkit-47Hh5w | The sandboxed WebKit process exited with Abort trap 6 during launch. |
| firefox-oZT0qX | The scoped native run reached Firefox startup and exited 1 with “Could not find profile folder.” |
| firefox-wW2H4X | Retrying the bundled Firefox with its temporary directory under /private/tmp produced the same startup error. |
| firefox-vixyKD | Passing an existing private temporary profile path to the bundled Firefox also produced the same startup error. |
| webkit-2zWFdI | WebKit 26.6 completed all eight test groups. Seven passed. The 1024 px standalone support group failed when the triage select intercepted the Image limits centre. |
| firefox-E70ZtO | The separately installed Firefox 160.0.1 launched through Playwright’s moz-firefox channel. The 5.5 second harness timeout expired across this attempt. Screenshots and error rows are preserved in the attempt folder. |
| Firefox readiness diagnostic | The same Firefox at 390 px rendered the verified admin manifest, an authenticated owner session read and USD 24.00 on the booster pay record after 10.5 seconds. The replay then allowed 45 seconds for document readiness and 30 seconds for rendered controls. |

Each launched browser used an isolated fixture session and profile. Firefox CSP messages recorded by the Playwright channel stay in its raw rows.
