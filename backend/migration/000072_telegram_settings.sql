-- +goose NO TRANSACTION
-- +goose Up
-- Card #1152: what the owner's Telegram bot remembers between restarts: until
-- when alerts are paused, and which kinds are switched off. No message text
-- and nothing about a customer.
CREATE TABLE telegram_settings (
  name VARCHAR(64) NOT NULL PRIMARY KEY,
  value VARCHAR(255) NOT NULL,
  updated_at DATETIME(6) NOT NULL
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- Card #1154: top-ups and refunds of one day, without reading every one ever made.
CREATE INDEX wallet_entry_kind_time ON wallet_entries (kind, created_at);

-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'telegram settings are forward-only';
