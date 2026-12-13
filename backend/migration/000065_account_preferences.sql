-- +goose NO TRANSACTION
-- +goose Up
-- Card #557: two account preferences the design canvas shows.
--
-- notify_availability: the "Package availability emails" switch on the
-- customer's Preferences page. It gates availability emails for every package
-- the person follows; each subscription keeps its own consent and state, so
-- turning it back on resumes them. Existing accounts keep receiving them.
ALTER TABLE users ADD COLUMN notify_availability TINYINT(1) NOT NULL DEFAULT 1;
-- time_zone: the customer's IANA time zone from the Settings page, used for
-- times in customer emails (owner, 13 December 2026: "Save on account").
-- Empty means not chosen; emails then show UTC.
ALTER TABLE users ADD COLUMN time_zone VARCHAR(64) NOT NULL DEFAULT '';

-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'account preferences are forward-only';
