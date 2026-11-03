-- +goose NO TRANSACTION
-- +goose Up
CREATE TABLE wallet_settings (
 id INT PRIMARY KEY, version INT NOT NULL, fee_mode VARCHAR(16) NOT NULL, rate_mode VARCHAR(16) NOT NULL,
 min_topup_minor BIGINT NOT NULL, min_withdraw_minor BIGINT NOT NULL
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;
INSERT INTO wallet_settings VALUES (1,1,'customer','fixed',1000,1000);

CREATE TABLE wallets (
 user_id VARCHAR(36) PRIMARY KEY, available_minor BIGINT NOT NULL DEFAULT 0, held_minor BIGINT NOT NULL DEFAULT 0,
 frozen BOOLEAN NOT NULL DEFAULT FALSE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE wallet_entries (
 id VARCHAR(36) PRIMARY KEY, user_id VARCHAR(36) NOT NULL, kind VARCHAR(32) NOT NULL,
 reference_id VARCHAR(100) NOT NULL, order_id VARCHAR(36) NOT NULL, available_delta BIGINT NOT NULL,
 held_delta BIGINT NOT NULL, created_at DATETIME(6) NOT NULL,
 UNIQUE KEY wallet_entry_source (kind,reference_id), KEY wallet_user_history (user_id,created_at,id),
 KEY wallet_order_refunds (order_id,kind)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE wallet_topups (
 id VARCHAR(36) PRIMARY KEY, user_id VARCHAR(36) NOT NULL, request_key VARCHAR(36) NOT NULL,
 policy_id VARCHAR(36) NOT NULL, amount_minor BIGINT NOT NULL, merchant_account VARCHAR(100) NOT NULL, settings_version INT NOT NULL,
 fee_mode VARCHAR(16) NOT NULL, rate_mode VARCHAR(16) NOT NULL, state VARCHAR(24) NOT NULL,
 reversal_seen BOOLEAN NOT NULL DEFAULT FALSE, invoice_id VARCHAR(32) NULL, credited_payment_id VARCHAR(32) NULL, checkout_url VARCHAR(256) NOT NULL DEFAULT '',
 created_at DATETIME(6) NOT NULL, UNIQUE KEY wallet_topup_request (user_id,request_key),
 UNIQUE KEY wallet_topup_invoice (merchant_account,invoice_id), UNIQUE KEY wallet_topup_payment (merchant_account,credited_payment_id),
 KEY wallet_topup_history (user_id,created_at,id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE wallet_withdrawals (
 id VARCHAR(36) PRIMARY KEY, user_id VARCHAR(36) NOT NULL, request_key VARCHAR(36) NOT NULL,
 amount_minor BIGINT NOT NULL, settings_version INT NOT NULL, currency VARCHAR(32) NOT NULL, network VARCHAR(32) NOT NULL,
 address VARCHAR(256) NOT NULL, memo VARCHAR(128) NOT NULL, state VARCHAR(16) NOT NULL,
 sent_at DATETIME(6) NULL, transaction_hash VARCHAR(128) NULL, reason VARCHAR(2000) NOT NULL DEFAULT '', claimed_by VARCHAR(36) NULL, decided_by VARCHAR(36) NULL,
 created_at DATETIME(6) NOT NULL, decided_at DATETIME(6) NULL,
 UNIQUE KEY wallet_withdraw_request (user_id,request_key), UNIQUE KEY wallet_withdraw_proof (network,transaction_hash),
 KEY wallet_withdraw_queue (state,created_at,id), KEY wallet_withdraw_history (user_id,created_at,id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

CREATE TABLE wallet_conversions (
 transfer_id VARCHAR(36) NOT NULL, version INT NOT NULL,
 original_amount VARCHAR(128) NOT NULL, currency VARCHAR(32) NOT NULL, network VARCHAR(64) NOT NULL,
 amount_minor BIGINT NOT NULL, terms VARCHAR(2000) NOT NULL, proposed_by VARCHAR(36) NOT NULL,
 proposed_at DATETIME(6) NOT NULL, accepted_at DATETIME(6) NULL,
 PRIMARY KEY (transfer_id,version)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'wallet balances, evidence, holds and immutable entries are forward-only';
