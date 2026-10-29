-- +goose NO TRANSACTION
-- +goose Up
-- Old attempts never acquire replay authority by migration. New attempts opt
-- in before their first POST; response classification can permanently remove it.
ALTER TABLE supplier_native_attempts ADD COLUMN replay_allowed BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE supplier_native_attempts ADD COLUMN replay_count BIGINT NOT NULL DEFAULT 0;
ALTER TABLE supplier_native_attempts ADD COLUMN last_replay_at DATETIME(6) NULL;

-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'FazerCards recovery fences are forward-only';
