-- +goose NO TRANSACTION
-- +goose Up
ALTER TABLE secret_bundles MODIFY COLUMN purpose ENUM('game_access','account_transfer','chat_form','supplier_input','supplier_delivery','supplier_error','supplier_request') NOT NULL;
-- Identity capacity only: runtime validation remains provider-specific.
ALTER TABLE supplier_connections MODIFY COLUMN merchant_id VARCHAR(64) NOT NULL DEFAULT '';
ALTER TABLE supplier_imports MODIFY COLUMN merchant_id VARCHAR(64) NOT NULL;
ALTER TABLE supplier_purchases MODIFY COLUMN merchant_id VARCHAR(64) NOT NULL;
ALTER TABLE supplier_purchases MODIFY COLUMN provider_id VARCHAR(80) NULL;
ALTER TABLE supplier_purchases MODIFY COLUMN candidate_provider_id VARCHAR(80) NOT NULL DEFAULT '';
ALTER TABLE supplier_attempts MODIFY COLUMN provider_id VARCHAR(80) NULL;

CREATE TABLE supplier_native_attempts (
 id VARCHAR(36) NOT NULL PRIMARY KEY,
 purchase_id VARCHAR(36) NOT NULL,
 merchant_id VARCHAR(64) NOT NULL,
 request_secret_id VARCHAR(36) NOT NULL,
 request_digest VARCHAR(64) NOT NULL,
 provider_id VARCHAR(80) NULL,
 public_id VARCHAR(80) NULL,
 scan JSON NULL,
 created_at DATETIME(6) NOT NULL,
 updated_at DATETIME(6) NOT NULL,
 UNIQUE KEY supplier_native_purchase (purchase_id),
 UNIQUE KEY supplier_native_provider (merchant_id,provider_id),
 UNIQUE KEY supplier_native_public (merchant_id,public_id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE supplier_read_slots (
 id VARCHAR(64) NOT NULL PRIMARY KEY,
 next_at DATETIME(6) NOT NULL
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- Draft mode is explicit. Immutable historical publications and accepted
-- purchases are deliberately not rewritten or converted into routing plans.
ALTER TABLE shop_products ADD COLUMN sourcing_mode VARCHAR(16) NOT NULL DEFAULT 'manual';
UPDATE shop_products p SET sourcing_mode='legacy'
WHERE EXISTS (SELECT 1 FROM supplier_bindings b WHERE b.shop_product_id=p.id);

CREATE TABLE supplier_offer_links (
 id VARCHAR(36) NOT NULL PRIMARY KEY,
 shop_product_id VARCHAR(36) NOT NULL,
 connection_id VARCHAR(32) NOT NULL,
 merchant_id VARCHAR(64) NOT NULL,
 product_id VARCHAR(240) NOT NULL,
 offer_id VARCHAR(240) NOT NULL,
 version BIGINT NOT NULL DEFAULT 1,
 current_revision VARCHAR(36) NOT NULL,
 enabled BOOLEAN NOT NULL DEFAULT FALSE,
 created_by VARCHAR(36) NOT NULL,
 updated_by VARCHAR(36) NOT NULL,
 created_at DATETIME(6) NOT NULL,
 updated_at DATETIME(6) NOT NULL,
 UNIQUE KEY supplier_offer_link_source (connection_id,merchant_id,product_id,offer_id),
 KEY supplier_offer_link_product (shop_product_id,id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE supplier_offer_revisions (
 id VARCHAR(36) NOT NULL PRIMARY KEY,
 link_id VARCHAR(36) NOT NULL,
 version BIGINT NOT NULL,
 identity_digest VARCHAR(64) NOT NULL,
 data JSON NOT NULL,
 created_by VARCHAR(36) NOT NULL,
 created_at DATETIME(6) NOT NULL,
 UNIQUE KEY supplier_offer_revision_version (link_id,version)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE supplier_routing_bindings (
 id VARCHAR(36) NOT NULL PRIMARY KEY,
 shop_product_id VARCHAR(36) NOT NULL,
 release_id VARCHAR(36) NULL,
 data JSON NOT NULL,
 created_at DATETIME(6) NOT NULL,
 UNIQUE KEY supplier_routing_binding_release (release_id),
 KEY supplier_routing_binding_product (shop_product_id,id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE supplier_routing_quotes (
 id VARCHAR(36) NOT NULL PRIMARY KEY,
 user_id VARCHAR(36) NOT NULL,
 shop_product_id VARCHAR(36) NOT NULL,
 release_id VARCHAR(36) NOT NULL,
 data JSON NOT NULL,
 discount JSON NULL,
 order_id VARCHAR(36) NULL,
 expires_at DATETIME(6) NOT NULL,
 created_at DATETIME(6) NOT NULL,
 UNIQUE KEY supplier_routing_quote_order (order_id),
 KEY supplier_routing_quote_customer (user_id,expires_at)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE supplier_routing_plans (
 id VARCHAR(36) NOT NULL PRIMARY KEY,
 order_id VARCHAR(36) NOT NULL,
 contract_id VARCHAR(36) NOT NULL,
 user_id VARCHAR(36) NOT NULL,
 quote_id VARCHAR(36) NOT NULL,
 data JSON NOT NULL,
 input_secret_id VARCHAR(36) NOT NULL,
 state VARCHAR(32) NOT NULL DEFAULT 'awaiting_payment',
 version BIGINT NOT NULL DEFAULT 1,
 selected_purchase_id VARCHAR(36) NULL,
 selection JSON NULL,
 selected_at DATETIME(6) NULL,
 lease_owner VARCHAR(36) NOT NULL DEFAULT '',
 lease_until DATETIME(6) NULL,
 issue VARCHAR(64) NOT NULL DEFAULT '',
 next_check DATETIME(6) NOT NULL,
 created_at DATETIME(6) NOT NULL,
 updated_at DATETIME(6) NOT NULL,
 UNIQUE KEY supplier_routing_plan_order (order_id),
 UNIQUE KEY supplier_routing_plan_contract (contract_id),
 UNIQUE KEY supplier_routing_plan_quote (quote_id),
 UNIQUE KEY supplier_routing_plan_purchase (selected_purchase_id),
 KEY supplier_routing_plan_due (next_check,id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier routing approvals and accepted purchase plans are forward-only';
