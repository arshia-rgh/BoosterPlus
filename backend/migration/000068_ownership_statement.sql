-- +goose NO TRANSACTION
-- +goose Up
-- Card #571: which sentence the seller ticks before submitting an account
-- (owner, 23 December 2026: "I own this account and can transfer it.", for new
-- submissions only). Every submission that already exists, drafts included,
-- keeps the earlier sentence, so its record always shows the words declared.
-- 'authority': "I control this account and have authority to submit it for review"
-- 'transfer': "I own this account and can transfer it."
ALTER TABLE account_submissions ADD COLUMN ownership_statement ENUM('authority','transfer') NOT NULL DEFAULT 'authority';

-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'the declared ownership statement is forward-only';
