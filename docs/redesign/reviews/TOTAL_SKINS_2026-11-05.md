# Total skins review — 5 November 2026

Scope: the Total skins change and, as the owner asked, the complete final sell form and account listing form. Reviewer: an independent senior UI/UX designer agent, which decided the design first and reviewed rendered captures. Fixtures only, Chromium, at 320, 390, 820 and 1440 pixels.

## Rounds

1. **Decisions.** Field copy and position, editor actions, lower-total block, public table, and "Not specified" for existing listings with accepted records preserved.
2. **Review 1: FAIL.**
   - F-01 High: account facts broke mid-word at every width.
   - F-02 High: a stale lower-total error stayed after the groups changed.
   - F-03 Medium: the designer's own help copy contradicted "This is private review information".
   - F-04 Medium: the empty Skin collection sat in half a column and jumped to full width when a group was added.
   - F-05 Low: authored catalog text, including "Matches · 1".
   - Coverage was also missing for several states.
3. **Review 2: FAIL.** F-01, F-02, F-03 and F-05 were verified, F-05 in the fixture only. F-04 was still open: the rule had gone into a stylesheet the sell dialog does not always load. All the added coverage passed.
4. **Review 3: PASS.** F-04 verified fixed: the empty Skin collection spans both columns below the Highest rank and Total skins row, with no jump when groups are added and no regression at the four widths, including error states. "Why choose this account?" alone in the left column was judged acceptable, because field order is catalog data.

## Verdict

PASS: no remaining actionable findings in this scope. Passing means none were found in this review, not that none exist.

Release conditions the designer named, which are not design findings: apply the new field, its mapping and the help text to live MLBB, and have staff enter totals on existing listings.

## Accepted by the designer

The lower-total block uses the sum of group quantities. The admin order stays Hero count, Total skins, Why choose this account?, then the groups.

## Optional ideas, not required

Review and summary punctuation such as "Why choose this account?: This field…"; 10,000 with a separator; `Remove skin group` looks as primary as Continue; moving the collection help above the groups.

## Limits

No WebKit, physical device or screen-reader evidence. Fixtures use short rank and region values, so longer live values in the facts panel are unmeasured. The live MLBB catalog text is not edited yet.
