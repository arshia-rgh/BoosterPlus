-- +goose NO TRANSACTION
-- +goose Up
-- Owner-set game order (card #371, owner decision 3 on #375): lower first,
-- ties by slug. Mobile Legends leads; every other game follows it.
ALTER TABLE games ADD COLUMN display_order INT NOT NULL DEFAULT 100;
UPDATE games SET display_order = 1 WHERE slug = 'mobile-legends';

-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'the owner-set game order is forward-only';
