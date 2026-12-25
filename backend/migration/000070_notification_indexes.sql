-- +goose NO TRANSACTION
-- +goose Up
-- Card #1057: the notice list and its unread count read every notice an
-- account ever received. The list reads one page in id order from the first
-- index; the count and "mark all read" read only the account's unread rows
-- from the second. No data changes.
CREATE INDEX notification_recent ON notifications (user_id, id);
CREATE INDEX notification_unread ON notifications (user_id, read_at);

-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'notification indexes are forward-only';
