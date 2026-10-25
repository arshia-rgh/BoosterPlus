-- +goose NO TRANSACTION
-- +goose Up
ALTER TABLE secret_bundles MODIFY COLUMN purpose ENUM('game_access','account_transfer','chat_form','supplier_input','supplier_delivery','supplier_error') NOT NULL;
ALTER TABLE supplier_purchases ADD COLUMN attempt_id VARCHAR(36) NOT NULL DEFAULT '';
CREATE TABLE supplier_attempts (
 id VARCHAR(36) NOT NULL PRIMARY KEY,
 purchase_id VARCHAR(36) NOT NULL,
 connection_id VARCHAR(32) NOT NULL,
 number BIGINT NOT NULL,
 actor_id VARCHAR(36) NOT NULL DEFAULT '',
 state VARCHAR(32) NOT NULL DEFAULT 'prepared',
 provider_id VARCHAR(32) NULL,
 error_code VARCHAR(120) NOT NULL DEFAULT '',
 http_status INT NOT NULL DEFAULT 0,
 error_secret_id VARCHAR(36) NOT NULL DEFAULT '',
 observation_secret_id VARCHAR(36) NOT NULL DEFAULT '',
 disposition VARCHAR(32) NOT NULL DEFAULT 'unknown',
 created_at DATETIME(6) NOT NULL,
 updated_at DATETIME(6) NOT NULL,
 UNIQUE KEY supplier_attempt_number (purchase_id,number),
 UNIQUE KEY supplier_attempt_provider (connection_id,provider_id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;
-- Old error bodies were discarded. Never invent a retry permission for them.
INSERT INTO supplier_attempts (id,purchase_id,connection_id,number,state,provider_id,created_at,updated_at)
 SELECT id,id,connection_id,1,state,provider_id,created_at,updated_at FROM supplier_purchases;
UPDATE supplier_purchases SET attempt_id=id WHERE attempt_id='';
-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'supplier retry history requires forward recovery';
