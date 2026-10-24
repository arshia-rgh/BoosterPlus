-- +goose NO TRANSACTION
-- +goose Up
-- Run with API/worker writers stopped. Discounts are additive: staff rules,
-- their append-only revisions and seller discount requests. No existing row is
-- rewritten; a NULL browse key means "order by the published amount".
CREATE TABLE discounts (
 id VARCHAR(36) NOT NULL PRIMARY KEY,
 version INT NOT NULL DEFAULT 1,
 status VARCHAR(16) NOT NULL,
 scope VARCHAR(16) NOT NULL,
 percent INT NOT NULL,
 starts_at DATETIME(6) NOT NULL,
 ends_at DATETIME(6) NULL,
 definition JSON NOT NULL,
 request_key VARCHAR(36) NOT NULL,
 request_hash VARCHAR(64) NOT NULL,
 created_by VARCHAR(36) NOT NULL,
 updated_by VARCHAR(36) NOT NULL,
 created_at DATETIME(6) NOT NULL,
 updated_at DATETIME(6) NOT NULL,
 UNIQUE KEY discount_request (created_by,request_key),
 KEY discount_live (status,starts_at,ends_at,id),
 KEY discount_admin (status,updated_at,id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;
CREATE TABLE discount_revisions (
 id VARCHAR(36) NOT NULL PRIMARY KEY,
 discount_id VARCHAR(36) NOT NULL,
 version INT NOT NULL,
 status VARCHAR(16) NOT NULL,
 action VARCHAR(24) NOT NULL,
 definition JSON NOT NULL,
 actor_id VARCHAR(36) NOT NULL,
 created_at DATETIME(6) NOT NULL,
 UNIQUE KEY discount_revision (discount_id,version)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;
-- One pending and one live request per listing are enforced by nullable
-- unique keys; terminal rows clear them and keep their history.
CREATE TABLE seller_discounts (
 id VARCHAR(36) NOT NULL PRIMARY KEY,
 listing_id VARCHAR(36) NOT NULL,
 offer_id VARCHAR(36) NOT NULL,
 offer_version INT NOT NULL,
 release_id VARCHAR(36) NOT NULL,
 seller_id VARCHAR(36) NOT NULL,
 percent INT NOT NULL,
 ends_at DATETIME(6) NULL,
 state VARCHAR(16) NOT NULL,
 pending_listing_id VARCHAR(36) NULL,
 live_listing_id VARCHAR(36) NULL,
 data JSON NOT NULL,
 request_key VARCHAR(36) NOT NULL,
 request_hash VARCHAR(64) NOT NULL,
 consented_at DATETIME(6) NOT NULL,
 decided_by VARCHAR(36) NOT NULL DEFAULT '',
 decided_at DATETIME(6) NULL,
 decision_note VARCHAR(300) NOT NULL DEFAULT '',
 removed_at DATETIME(6) NULL,
 version INT NOT NULL DEFAULT 1,
 created_at DATETIME(6) NOT NULL,
 updated_at DATETIME(6) NOT NULL,
 UNIQUE KEY seller_discount_request (seller_id,request_key),
 UNIQUE KEY seller_discount_pending (pending_listing_id),
 UNIQUE KEY seller_discount_live (live_listing_id),
 KEY seller_discount_queue (state,created_at,id),
 KEY seller_discount_listing (listing_id,state,id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;
ALTER TABLE account_listings ADD COLUMN browse_amount_minor BIGINT NULL;
CREATE INDEX account_browse_price ON account_listings (state,game_id,browse_amount_minor,id);
ALTER TABLE supplier_quotes ADD COLUMN discount JSON NULL;
-- +goose Down
-- The runner refuses this step once any seller discount was approved, because
-- paid contracts and payout amendments may then reference it.
ALTER TABLE supplier_quotes DROP COLUMN discount;
DROP INDEX account_browse_price ON account_listings;
ALTER TABLE account_listings DROP COLUMN browse_amount_minor;
DROP TABLE seller_discounts;
DROP TABLE discount_revisions;
DROP TABLE discounts;
