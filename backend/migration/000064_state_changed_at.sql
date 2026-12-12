-- +goose NO TRANSACTION
-- +goose Up
-- Staff tables (card #150): when an order or a conversation entered its
-- current state, so staff queues can show "Waiting" and sort oldest first on
-- the server. Every state change writes it from now on.
--
-- Rows written before this migration have no record of their last state
-- change. They take the last time the row changed in a way a state change
-- also does (orders: updated_at; conversations: public_updated_at), which is
-- never earlier than the real change, so an older row reads as waiting no
-- longer than it has.
ALTER TABLE orders ADD COLUMN state_changed_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6);
UPDATE orders SET state_changed_at = updated_at;
ALTER TABLE conversations ADD COLUMN state_changed_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6);
UPDATE conversations SET state_changed_at = public_updated_at;
CREATE INDEX order_state_age ON orders (state, state_changed_at, id);
CREATE INDEX order_state_changed ON orders (state_changed_at, id);
CREATE INDEX order_updated ON orders (updated_at, id);
CREATE INDEX conversation_state_age ON conversations (state, state_changed_at, id);
CREATE INDEX conversation_state_changed ON conversations (state_changed_at, id);

-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'state change times are forward-only';
