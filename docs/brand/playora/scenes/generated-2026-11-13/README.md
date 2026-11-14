# Generated PLAYORA scene artwork

Seven requested scenes and fourteen optional layer images generated using the built-in OpenAI image generator. Work followed `IMAGE_BRIEFS_2026-11-13.md`; the folder retains that brief date. Generation extended into 14 November Tehran time. No existing art or application code was replaced, and nothing was published.

## Images

| Scene | Native base size | Main image | Transparent subject | Empty background |
|---|---:|---|---|---|
| main | 1672 × 941 | [main.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/main.png) | [main-subject.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/layers/main-subject.png) | [main-background.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/layers/main-background.png) |
| boost | 1672 × 941 | [boost.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/boost.png) | [boost-subject.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/layers/boost-subject.png) | [boost-background.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/layers/boost-background.png) |
| shop | 1672 × 941 | [shop.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/shop.png) | [shop-subject.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/layers/shop-subject.png) | [shop-background.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/layers/shop-background.png) |
| accounts | 1672 × 941 | [accounts.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/accounts.png) | [accounts-subject.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/layers/accounts-subject.png) | [accounts-background.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/layers/accounts-background.png) |
| news | 1672 × 941 | [news.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/news.png) | [news-subject.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/layers/news-subject.png) | [news-background.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/layers/news-background.png) |
| climb | 1254 × 1254 | [climb.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/climb.png) | [climb-subject.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/layers/climb-subject.png) | [climb-background.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/layers/climb-background.png) |
| handoff | 1672 × 941 | [handoff.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/handoff.png) | [handoff-subject.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/layers/handoff-subject.png) | [handoff-background.png](/Users/arshia/Projects/sites/boosting/docs/brand/playora/scenes/generated-2026-11-13/layers/handoff-background.png) |

## Delivery limitations

- **Resolution requirement not met:** the tool returned 1672 × 941 landscape images and a 1254 × 1254 square despite the larger requested dimensions. Files are native outputs; no enlargement, resampling or invented detail was applied.
- sRGB was requested, but the PNG files are untagged RGB/RGBA with no embedded sRGB or ICC profile. A tagged sRGB master is not claimed.
- The generator interface is OpenAI `image_gen.imagegen`; the exact underlying model/version is not exposed.
- The optional subject layers contain real alpha transparency, verified by decoding it. They are generated extractions rather than lossless selections. They have edge speckling/fringing and some repainted detail; their placement and seams need review before production compositing. Nonzero-alpha medians are recorded in `verification.json`.
- Handoff's subject is 1671 × 941, one pixel narrower than its 1672 × 941 base/background; that mismatch was preserved and not silently resampled.
- Boost's cape extremes extend beyond the requested side bands, though the champions are fully visible and the central path stays unobstructed. Climb's lowest stairs are about 40% wide rather than 30%, and its layer join near 61–63% height needs seam review. Exact path geometry must be checked with the future rank overlay.
- Cropping necessarily removes scenery; a centered 21:9 crop of the square Climb image cannot retain both its high gate and lowest stair. The local gallery exposes the requested crop ratios for owner review.

## Records and review

- `prompts/` holds the exact base, edit and layer prompts. `accounts-subject-alignment.txt` belongs to an interrupted helper attempt with no claimed output; the selected corrected extraction uses `accounts-subject-final.txt`.
- Each main image has an adjacent JSON provenance record. Layer details are in that record and/or a layer-specific JSON. `TERMS.md` records the provider and official terms links. These records establish provenance, not a legal guarantee of uniqueness.
- `verification.json` records file dimensions, hashes, PNG CRC validation, decompressed-data validation, color-profile tags, content-credentials presence and actual alpha counts for all 21 delivered PNGs.
- `index.html` is a standalone local gallery with full, 21:9, 0.95:1 and 1:1 views. Its references were checked; interactive browser review did not run because the browser blocks local-file URLs. Images were visually inspected directly.
- `drafts/` preserves initial generations and the first oversized Accounts extraction. They are not the selected final images.
- `ALL_PATHS.txt` is the complete absolute-path inventory, including prompts, metadata and retained drafts. `IMAGE_PATHS.txt` lists only the 21 delivered images.

The file set is complete as generated artwork. It does not yet meet the brief's native-resolution/profile requirements or constitute production-ready layer integration.
