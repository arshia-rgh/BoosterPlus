-- +goose NO TRANSACTION
-- +goose Up
-- One public listing per product identity. Claims are written by publication
-- and catalog automation; merged duplicates keep their old URL as an alias.
CREATE TABLE shop_public_identities (
 id VARCHAR(64) NOT NULL PRIMARY KEY,
 game_id VARCHAR(36) NOT NULL,
 shop_product_id VARCHAR(36) NOT NULL,
 created_at DATETIME(6) NOT NULL,
 updated_at DATETIME(6) NOT NULL,
 UNIQUE KEY shop_public_identity_listing (shop_product_id),
 KEY shop_public_identity_game (game_id,id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE shop_product_aliases (
 id VARCHAR(36) NOT NULL PRIMARY KEY,
 game_id VARCHAR(36) NOT NULL,
 canonical_product_id VARCHAR(36) NOT NULL,
 identity_id VARCHAR(64) NOT NULL,
 created_at DATETIME(6) NOT NULL,
 KEY shop_product_alias_canonical (canonical_product_id,id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- Staff resolution text shown to customers is separate from internal notes.
-- Existing rows keep exactly what customers could already see.
ALTER TABLE shop_deliveries ADD COLUMN customer_message VARCHAR(2000) NOT NULL DEFAULT '';
UPDATE shop_deliveries SET customer_message = note WHERE customer_message = '';

-- At most one order-creation request per supplier obligation. Any obligation
-- whose create was ever claimed (including one reset by the retired staff
-- retry) is permanently marked; dispatch refuses a marked obligation.
ALTER TABLE supplier_purchases ADD COLUMN create_claimed_at DATETIME(6) NULL;
UPDATE supplier_purchases SET create_claimed_at = updated_at WHERE create_claimed_at IS NULL AND (post_claimed = TRUE OR id IN (SELECT purchase_id FROM supplier_attempts WHERE number > 1 OR state NOT IN ('prepared', 'preflight_failed')));

-- Same-key FazerCards recovery POSTs are retired; no attempt keeps replay authority.
UPDATE supplier_native_attempts SET replay_allowed = FALSE WHERE replay_allowed = TRUE;

-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'public identity claims and single-submission fences are forward-only';
