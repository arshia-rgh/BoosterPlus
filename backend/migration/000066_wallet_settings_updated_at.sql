-- +goose NO TRANSACTION
-- +goose Up
-- Card #570 (owner, 21 December 2026: "All as recommended", question 13):
-- Wallet settings show "Saved [date]". The owner's save writes it from now on.
-- Settings saved before this migration have no recorded save time, so the
-- column starts empty and the page shows no date until the next save; a
-- backfilled time would be invented.
ALTER TABLE wallet_settings ADD COLUMN updated_at DATETIME(6) NULL;

-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'wallet settings save time is forward-only';
