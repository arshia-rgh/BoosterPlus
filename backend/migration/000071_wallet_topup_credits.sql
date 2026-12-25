-- +goose NO TRANSACTION
-- +goose Up
-- Card #17: staff credit what arrived when a top-up was partly paid, paid late,
-- overpaid or paid by an extra payment. One row per provider payment, so a
-- payment can never be credited by staff twice. The cash itself is a normal
-- wallet_entries row with kind 'topup' and this record_id as its reference.
CREATE TABLE wallet_topup_credits (
  record_id VARCHAR(36) NOT NULL PRIMARY KEY,
  topup_id VARCHAR(36) NOT NULL,
  kind VARCHAR(16) NOT NULL,
  amount_minor BIGINT NOT NULL,
  request_key VARCHAR(36) NOT NULL,
  actor_id VARCHAR(36) NOT NULL,
  reason VARCHAR(2000) NOT NULL,
  created_at DATETIME(6) NOT NULL,
  KEY wallet_topup_credit_topup (topup_id)
) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;

-- What the provider ever reported, kept once per payment: when money was first
-- seen, and that it was refunded even if a later answer omits it. The history
-- grows with every read, so pages and decisions must not scan it.
ALTER TABLE payment_records ADD COLUMN first_paid_at DATETIME(6) NULL;
ALTER TABLE payment_records ADD COLUMN refunded_at DATETIME(6) NULL;
UPDATE payment_records r JOIN (
  SELECT record_id,
    MIN(CASE WHEN JSON_UNQUOTE(JSON_EXTRACT(data,'$.ActuallyPaid')) REGEXP '^[0-9.]*[1-9]' THEN created_at END) AS paid,
    MIN(CASE WHEN JSON_UNQUOTE(JSON_EXTRACT(data,'$.Status'))='refunded' THEN created_at END) AS refunded
  FROM payment_observations GROUP BY record_id
) o ON o.record_id=r.id SET r.first_paid_at=o.paid, r.refunded_at=o.refunded;

-- +goose Down
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'staff top-up credits are forward-only';
