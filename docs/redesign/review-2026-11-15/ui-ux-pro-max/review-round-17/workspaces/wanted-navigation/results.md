# Wanted accounts → Submissions

**P2 · A default-game selection can cancel a sidebar navigation.** On build 20, a signed-in owner at the bare `/admin/wanted-accounts` URL activated Submissions in the sidebar at 1440 × 900 DPR 2. The probe held the genuine catalog response, then released it at the trusted click. The response contained five games and began with Mobile Legends.

| Input and catalog response | Observed route and final visible screen |
| --- | --- |
| Pointer, released on click | The link targeted `/admin/submissions`. After 19.9 ms the application replaced the current route with `/admin/wanted-accounts?game=mobile-legends`. The heading and selected sidebar item both read Wanted accounts. |
| Keyboard Enter, released on activation | The link targeted `/admin/submissions`. After 25.2 ms the application replaced the current route with the same Wanted accounts URL. The heading and selected sidebar item both read Wanted accounts. |
| Pointer, released 1.1 seconds after click | The application pushed `/admin/submissions` before the catalog response arrived. The heading and sidebar selection remained Submissions. |
| Keyboard Enter after the default game had already applied | The application pushed `/admin/submissions`, with the Account sales queue visible. |
| Direct Submissions visit | The heading and sidebar selection both read Submissions. |

The destination never committed in either failed run. The default-game query update should yield to the owner’s navigation. These were 2D Chromium checks against `uxpro.localhost:5302` on admin manifest `92538960`. The requests were read-only. [Event ordering and observed routes](build20a/observations.json) · [Pointer failure](build20a/pointer.png) · [Keyboard failure](build20a/enter.png) · [Late release control](build20a/pointer-late.png) · [Ordinary navigation](build20a/normal.png)
