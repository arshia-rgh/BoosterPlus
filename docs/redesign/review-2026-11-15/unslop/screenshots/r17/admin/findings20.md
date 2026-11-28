# Build 20 admin findings

## P2 · Supplier settings remain editable on phones

On `/admin/shop/suppliers`, as Owner or Administrator at 390 or 767 px, use **Manage automation** on the Mobile Legends rule. It exposes an enabled automatic-publication checkbox, a default markup field, template choices/removals and **Save automation**. The same editor is available at 768 px and above. **Refresh catalog now** is also enabled on the phone and queues a refresh in the application. Opening **Refresh supplier catalog** exposes **Import private catalog**. Connection settings offers its markup editor to both roles and **Pause new live purchases** to the owner. The reviewer opened panels only. A request guard recorded zero attempted mutations.

R-088 requires admin editors below 768 px to show a read-only summary and the larger-screen notice. Keep the supplier library browsable and apply that rule to its editing and operational actions. The route-wide automated check misses this editor because Manage automation is a plain list-page button. [Phone editor](supplier-controls20/owner-390-markup.png) · [Connection controls](supplier-controls20/owner-390-1.png) · [Private import](supplier-controls20/admin-390-2.png) · [Five-width results for both roles](suppliers20/rows.jsonl)

## P2 · Seller discount decisions remain active on phones

On `/admin/discounts/requests/5eed215b-ce04-40cf-86dc-40c3c08df38f`, both staff roles at 390 and 767 px can see an enabled **Approve discount**. Choosing **Reject** opens an editable **Reason for the seller** and enabled **Reject request**. The page states that approving the discount changes the listing price and determines the seller payout if it sells at that price. Both controls remain present from 768 px up. No decisions were submitted. The standard phone scan's listing lookup fails to discover this ID. Adding the fixture ID made the owner scan flag the page.

Retain the request terms and buyer preview below 768 px and apply the read-only treatment to the decision region. [Phone decision](discount20/owner-390.png) · [Staff roles and breakpoint](discount20/rows.jsonl) · [Extended owner scan](phone20-owner.log)

## P3 · The private news preview widens the tablet page

At 768 × 1024, open `/admin/news/5eed8606-0250-4107-8d55-553526827108?section=preview`. The authenticated record shell, article, and code block reach x=840. The whole document can scroll 72 px sideways. At 800 px the excess is 40 px. At 840, 1024 and 1440 the document fits. At 390 the editor is locked. Contain the article's intrinsic width within the available grid area and keep any necessary code-line scrolling inside the code block. [Tablet preview](news-preview20/768.png) · [Widths and actual sideways scroll](news-preview20/rows.jsonl)

## P3 · Repeated contextual return links on other admin records

Seven directly opened record types show two return links to the exact same list URL at 390 and 1440. They are the account listing, pay agreement, news article, shop product, automatic discount, submission and support conversation. On the phone shop product the two links both say **Shop products**, separated by the larger-screen notice. The specific admin review record in W1 has one contextual return on its failed read. Preserve list state when consolidating links. [Shop record](contextual-links20/390--admin-shop-5eed7dc7-9d62-43b1-805e-3442c34ece10.png) · [Direct-link destinations](contextual-links20/rows.jsonl)

## P3 · Customer refund headings miss the money treatment

The two closed-history customer orders show **USD 12.00 to your wallet** and **USD 8.00 to your wallet**. Each heading uses the body colour, rgb(238,243,236), and normal numerals for the amount as well as the explanatory text. The payment section and local refund reads matched the USD 12.00 and USD 8.00 values across all 24 width/motion cases. Apply the money style to the currency and amount within this customer refund heading. The admin versions of both records passed W2. [Customer USD 12.00](transfer-values20/maya--orders-1b7f17f9-0de7-4000-8000-000000000014-section-payment.png) · [Customer USD 8.00](transfer-values20/maya--orders-60860a64-0de7-4000-8000-000000000016-section-payment.png) · [Fixture reads and computed styles](transfer-values20/rows.jsonl)
