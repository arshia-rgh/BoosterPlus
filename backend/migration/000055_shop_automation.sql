-- +goose NO TRANSACTION
-- +goose Up
CREATE TABLE shop_automation_rules (
 id VARCHAR(36) NOT NULL PRIMARY KEY,
 version BIGINT NOT NULL DEFAULT 1,
 enabled BOOLEAN NOT NULL DEFAULT FALSE,
 markup_bps BIGINT NOT NULL DEFAULT 1500,
 templates JSON NOT NULL,
 updated_by VARCHAR(36) NOT NULL,
 last_run_at DATETIME(6) NULL,
 summary JSON NULL,
 issue VARCHAR(64) NOT NULL DEFAULT '',
 lease_owner VARCHAR(36) NOT NULL DEFAULT '',
 lease_until DATETIME(6) NULL,
 created_at DATETIME(6) NOT NULL,
 updated_at DATETIME(6) NOT NULL
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE shop_automation_products (
 id VARCHAR(64) NOT NULL PRIMARY KEY,
 game_id VARCHAR(36) NOT NULL,
 rule_id VARCHAR(36) NOT NULL,
 shop_product_id VARCHAR(36) NOT NULL,
 created_at DATETIME(6) NOT NULL,
 UNIQUE KEY shop_automation_product_listing (shop_product_id),
 KEY shop_automation_product_game (game_id,id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'automatic catalog authority and published source identities are forward-only';
