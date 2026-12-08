-- +goose NO TRANSACTION
-- +goose Up
-- Homepage stage views (card #466): one count per game slug per UTC day of
-- home loader reads with a valid `?game=`. Nothing else is stored: no
-- address, cookie, session, account, user agent or referrer.
CREATE TABLE home_game_views (
  day DATE NOT NULL,
  slug VARCHAR(80) NOT NULL,
  views BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (day, slug)
);

-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'home game views are forward-only';
