-- +goose NO TRANSACTION
-- +goose Up
-- Card #564: a coarse "[Browser] on [OS]" name for each session on the
-- Sessions pages (owner, 21 December 2026: "All as recommended", then "Build
-- it under the current wording"). The server derives both families from the
-- User-Agent when it issues the session and keeps only a closed-set family
-- name: no version, no device model, no raw User-Agent and no IP address.
-- The values live only on the session row and go when the row is deleted.
-- Empty means unknown; existing sessions stay unknown.
ALTER TABLE auth_sessions ADD COLUMN browser_family VARCHAR(24) NOT NULL DEFAULT '';
ALTER TABLE auth_sessions ADD COLUMN os_family VARCHAR(24) NOT NULL DEFAULT '';

-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'session device labels are forward-only';
