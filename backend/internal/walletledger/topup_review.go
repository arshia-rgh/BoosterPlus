package walletledger

// TopupMoneyWaiting is true for a wallet_topups row "t" when NOWPayments
// reported money for it that staff can still credit: a payment that did not
// credit it, or at least one cent more than it asked for (card #17). More money
// on a payment staff already credited is not included: Reconciliation shows it
// as "funds_review", and the erasure hold reads that issue. The staff
// list, its filters, the dashboard count and the erasure hold share this rule;
// payments.reviewTopupPayment is the same rule for one payment.
const TopupMoneyWaiting = "(t.state NOT IN ('new','creating','uncertain','terms_review') AND EXISTS(SELECT 1 FROM payment_records r LEFT JOIN wallet_topup_credits c ON c.record_id=r.id WHERE r.account=t.merchant_account AND r.attempt_id=t.id AND c.record_id IS NULL AND r.state<>'closed' AND " + topupPaid + ">0 AND CASE WHEN r.payment_id=COALESCE(t.credited_payment_id,'') THEN " + topupStatus + "='finished' AND " + topupExpected + ">0 AND (" + topupPaid + "-" + topupExpected + ")*t.amount_minor>=" + topupExpected + " ELSE " + topupStatus + " NOT IN ('confirming','confirmed','sending','refunded') AND (COALESCE(" + topupExpected + ",0)<=0 OR " + topupPaid + "*t.amount_minor>=" + topupExpected + ") END))"

const (
	topupStatus   = "JSON_UNQUOTE(JSON_EXTRACT(r.data,'$.Status'))"
	topupPaid     = "CAST(JSON_UNQUOTE(JSON_EXTRACT(r.data,'$.ActuallyPaid')) AS DECIMAL(65,30))"
	topupExpected = "CAST(JSON_UNQUOTE(JSON_EXTRACT(r.data,'$.PayAmount')) AS DECIMAL(65,30))"
)
