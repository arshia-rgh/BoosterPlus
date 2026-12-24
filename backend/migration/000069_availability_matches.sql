-- +goose NO TRANSACTION
-- +goose Up
-- Card #928: which accounts fitted each account alert at its last check (owner,
-- 23 December 2026: publishing an unchanged account again must not email).
-- Existing alerts start empty and are filled by their first check. No personal
-- data: an alert target and a public account listing.
CREATE TABLE availability_matches (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  target_id VARCHAR(36) NOT NULL,
  listing_id VARCHAR(36) NOT NULL,
  UNIQUE KEY availability_match (target_id, listing_id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'remembered alert matches are forward-only';
