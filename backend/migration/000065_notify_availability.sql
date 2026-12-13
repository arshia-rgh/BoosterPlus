-- +goose NO TRANSACTION
-- +goose Up
-- Card #557: the "Package availability emails" switch on the customer's
-- Preferences page. It gates availability emails for every package the
-- person follows; each subscription keeps its own consent and state, so
-- turning it back on resumes them. Existing accounts keep receiving them.
ALTER TABLE users ADD COLUMN notify_availability TINYINT(1) NOT NULL DEFAULT 1;

-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'availability email preference is forward-only';
