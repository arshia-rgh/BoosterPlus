-- +goose NO TRANSACTION
-- +goose Up
-- Game art approval (card #374): staff see it and set it at once, without a
-- publish. A game shows its kit art (thumbnail, hub banner, homepage portal)
-- only while it is on. Mobile Legends keeps the asset-3 art the owner
-- approved on 19 November 2026; every other game starts with none.
ALTER TABLE games ADD COLUMN art_approved BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE games SET art_approved = TRUE WHERE slug = 'mobile-legends';

-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'game art approval is forward-only';
