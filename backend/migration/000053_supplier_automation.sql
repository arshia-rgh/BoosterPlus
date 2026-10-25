-- +goose NO TRANSACTION
-- +goose Up
ALTER TABLE supplier_connections ADD COLUMN check_lease_owner VARCHAR(36) NOT NULL DEFAULT '', ADD COLUMN check_lease_until DATETIME(6) NULL;
ALTER TABLE supplier_price_reviews ADD COLUMN automation JSON NULL,
 ADD COLUMN next_check_at DATETIME(6) NULL;
ALTER TABLE supplier_price_reviews ADD KEY supplier_price_review_due (connection_id,next_check_at,shop_product_id);
-- The owner authorized prospective publication of these eight exact saved
-- drafts on 25 October 2026. Capture approval, not a publication or content edit.
-- Later edits revoke it; runtime rechecks release, stock and publication rules.
INSERT INTO supplier_price_reviews
 (shop_product_id,connection_id,version,status,attention,release_id,run_id,checked_at,updated_at,automation,next_check_at)
SELECT p.id,'nexus-production',1,'unreleased','','','owner:autosupply194',UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),
 JSON_OBJECT('hold','unreleased','release','unreleased','availability','unknown',
 'observed_unreleased',JSON_EXTRACT('true','$'),'approval','owner-autosupply194','approved_version',p.version,
 'approved_draft',p.draft,'approved_binding',b.data),UTC_TIMESTAMP(6)
FROM shop_products p JOIN supplier_bindings b ON b.id=p.id
WHERE p.state='draft' AND p.current_release=''
 AND b.release_id IS NULL AND b.shop_product_id=p.id
 AND JSON_UNQUOTE(JSON_EXTRACT(b.data,'$.connection'))='nexus-production'
 AND JSON_UNQUOTE(JSON_EXTRACT(b.data,'$.override_minor'))=''
 AND (
 (p.id='3a2ac7c5-40d9-461c-bcad-af0121e141dd' AND p.version=4 AND JSON_UNQUOTE(JSON_EXTRACT(b.data,'$.product.id'))='mlbb:diamonds-global:257') OR
 (p.id='78ee023f-0203-41bc-9d6b-eaa117b9bf68' AND p.version=4 AND JSON_UNQUOTE(JSON_EXTRACT(b.data,'$.product.id'))='mlbb:diamonds-global:3688') OR
 (p.id='941e4576-b737-4e2b-9b52-a00b59329ffa' AND p.version=4 AND JSON_UNQUOTE(JSON_EXTRACT(b.data,'$.product.id'))='mlbb:diamonds-global:1412') OR
 (p.id='9b4c75e2-6f40-46cb-bba9-8dc71595a9da' AND p.version=4 AND JSON_UNQUOTE(JSON_EXTRACT(b.data,'$.product.id'))='mlbb:diamonds-global:2975') OR
 (p.id='a2ed8c38-ce90-4530-9f58-88eafc80161b' AND p.version=5 AND JSON_UNQUOTE(JSON_EXTRACT(b.data,'$.product.id'))='mlbb:diamonds-global:86') OR
 (p.id='a31c630f-84ad-435a-b64b-b2532dfb8295' AND p.version=4 AND JSON_UNQUOTE(JSON_EXTRACT(b.data,'$.product.id'))='mlbb:diamonds-global:172') OR
 (p.id='cb7fbc09-7ed0-4b7e-b793-c164a84fa6df' AND p.version=4 AND JSON_UNQUOTE(JSON_EXTRACT(b.data,'$.product.id'))='mlbb:diamonds-global:706') OR
 (p.id='dc55390a-a193-48d9-b3ea-7f3f046a5f50' AND p.version=4 AND JSON_UNQUOTE(JSON_EXTRACT(b.data,'$.product.id'))='mlbb:diamonds-global:6000'));
-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier purchase holds and automatic publication approvals are forward-only';
