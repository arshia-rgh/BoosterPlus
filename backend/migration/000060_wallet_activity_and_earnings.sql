-- +goose NO TRANSACTION
-- +goose Up
ALTER TABLE wallets ADD COLUMN version BIGINT NOT NULL DEFAULT 1, ADD COLUMN promo_minor BIGINT NOT NULL DEFAULT 0;
ALTER TABLE wallet_entries
 ADD COLUMN promo_delta BIGINT NOT NULL DEFAULT 0,
 ADD COLUMN sequence BIGINT NULL,
 ADD COLUMN cash_after_minor BIGINT NULL,
 ADD COLUMN held_after_minor BIGINT NULL,
 ADD COLUMN promo_after_minor BIGINT NULL,
 ADD COLUMN actor_id VARCHAR(36) NULL,
 ADD COLUMN reason VARCHAR(2000) NULL,
 ADD COLUMN source_context JSON NULL;
ALTER TABLE wallet_entries ADD UNIQUE KEY wallet_entry_sequence (user_id,sequence);

CREATE TABLE wallet_grants (
 id VARCHAR(36) PRIMARY KEY, user_id VARCHAR(36) NOT NULL, request_key VARCHAR(36) NOT NULL,
 request_hash VARCHAR(128) NOT NULL, owner_id VARCHAR(36) NOT NULL,
 amount_minor BIGINT NOT NULL, available_minor BIGINT NOT NULL DEFAULT 0,
 category_mask INT NOT NULL, reason VARCHAR(2000) NOT NULL,
 customer_message VARCHAR(300) NOT NULL, created_at DATETIME(6) NOT NULL,
 UNIQUE KEY wallet_grant_request (owner_id,request_key),
 KEY wallet_grant_person (user_id,created_at,id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE wallet_entry_sources (
 entry_id VARCHAR(36) NOT NULL, source_key VARCHAR(36) NOT NULL,
 order_id VARCHAR(36) NOT NULL, user_id VARCHAR(36) NOT NULL,
 amount_delta BIGINT NOT NULL, ordinal INT NOT NULL,
 PRIMARY KEY (entry_id,source_key),
 KEY wallet_source_order (order_id,source_key,entry_id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE booster_legacy_assignments (
 order_id VARCHAR(36) PRIMARY KEY
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;
INSERT INTO booster_legacy_assignments(order_id) SELECT order_id FROM fulfillments;

CREATE TABLE booster_pay_assignments (
 id VARCHAR(36) PRIMARY KEY, order_id VARCHAR(36) NOT NULL, fulfillment_id VARCHAR(36) NOT NULL,
 booster_id VARCHAR(36) NOT NULL, current_order_id VARCHAR(36) NULL,
 current_agreement_id VARCHAR(36) NOT NULL, version INT NOT NULL DEFAULT 1,
 settlement_required BOOLEAN NOT NULL DEFAULT FALSE,
 reviewed_refunds_digest VARCHAR(64) NOT NULL DEFAULT '',
 settlement_reason VARCHAR(2000) NOT NULL DEFAULT '', settlement_evidence VARCHAR(2000) NOT NULL DEFAULT '',
 settlement_by VARCHAR(36) NULL, settlement_at DATETIME(6) NULL,
 work_approved_by VARCHAR(36) NULL, work_approved_at DATETIME(6) NULL,
 work_evidence VARCHAR(2000) NOT NULL DEFAULT '',
 created_at DATETIME(6) NOT NULL, updated_at DATETIME(6) NOT NULL,
 UNIQUE KEY booster_pay_current_assignment(current_order_id),
 KEY booster_pay_person(booster_id,created_at,id), KEY booster_pay_order(order_id,created_at,id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE booster_pay_agreements (
 id VARCHAR(36) PRIMARY KEY, assignment_id VARCHAR(36) NOT NULL,
 revision INT NOT NULL, replaces_id VARCHAR(36) NULL, state VARCHAR(16) NOT NULL,
 net_minor BIGINT NOT NULL, terms VARCHAR(4000) NOT NULL, reason VARCHAR(2000) NOT NULL,
 evidence VARCHAR(2000) NOT NULL DEFAULT '',
 reviewed_refunds_digest VARCHAR(64) NOT NULL DEFAULT '',
 created_by VARCHAR(36) NOT NULL, request_key VARCHAR(36) NOT NULL,
 created_at DATETIME(6) NOT NULL, accepted_at DATETIME(6) NULL, updated_at DATETIME(6) NOT NULL,
 UNIQUE KEY booster_pay_revision(assignment_id,revision),
 UNIQUE KEY booster_pay_request(created_by,request_key)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE booster_pay_releases (
 assignment_id VARCHAR(36) PRIMARY KEY, agreement_id VARCHAR(36) NOT NULL,
 net_minor BIGINT NOT NULL, released_by VARCHAR(36) NOT NULL, reason VARCHAR(2000) NOT NULL,
 released_at DATETIME(6) NOT NULL,
 UNIQUE KEY booster_pay_agreement_release(agreement_id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE booster_pay_events (
 id VARCHAR(36) PRIMARY KEY, assignment_id VARCHAR(36) NOT NULL,
 agreement_id VARCHAR(36) NOT NULL, action VARCHAR(32) NOT NULL, actor_id VARCHAR(36) NOT NULL,
 detail VARCHAR(4000) NOT NULL, created_at DATETIME(6) NOT NULL,
 KEY booster_pay_history(assignment_id,created_at,id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE seller_wallet_settlements (
 id VARCHAR(36) PRIMARY KEY, transfer_id VARCHAR(36) NOT NULL, transfer_version INT NOT NULL, seller_offer_id VARCHAR(36) NOT NULL,
 request_key VARCHAR(36) NOT NULL, request_hash VARCHAR(128) NOT NULL, refund_fingerprint VARCHAR(128) NOT NULL,
 original_minor BIGINT NOT NULL, payable_minor BIGINT NOT NULL, refunded_minor BIGINT NOT NULL,
 decision VARCHAR(16) NOT NULL, reason VARCHAR(2000) NOT NULL, basis VARCHAR(2000) NOT NULL,
 evidence VARCHAR(2000) NOT NULL, seller_response VARCHAR(2000) NOT NULL,
 actor_id VARCHAR(36) NOT NULL, created_at DATETIME(6) NOT NULL,
 UNIQUE KEY seller_settlement_request (actor_id,request_key),
 KEY seller_settlement_history (transfer_id,transfer_version,id),
 KEY seller_settlement_refunds (transfer_id,refund_fingerprint)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'wallet source allocations, grant rights and accepted earnings are forward-only';
