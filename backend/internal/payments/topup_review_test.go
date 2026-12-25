package payments

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments/nowpayments"
)

func TestTopupReviewDecidesFromTheQuoteOnly(t *testing.T) {
	t.Parallel()
	base := nowpayments.Payment{ID: "7", InvoiceID: "1", PriceAmount: "20", PriceCurrency: "usd", PayCurrency: "usdtbsc", Network: "bsc", PayAmount: "20.3", ActuallyPaid: "10", Status: "partially_paid"}
	open := topupEvidence{amount: "2000", state: "review", invoice: "1"}
	own, other := open, open
	own.payment, own.state = "7", "settled"
	other.payment, other.state = "6", "settled"
	for name, c := range map[string]struct {
		row      topupEvidence
		edit     func(*nowpayments.Payment)
		refunded bool
		kind     string
		value    int64
		credit   bool
	}{
		"partly paid, rounded down": {open, func(*nowpayments.Payment) {}, false, topupPartial, 985, true},
		"late":                      {open, func(p *nowpayments.Payment) { p.Status, p.ActuallyPaid = "expired", "20.3" }, false, topupLate, 2000, true},
		"late and short":            {open, func(p *nowpayments.Payment) { p.Status = "expired" }, false, topupLate, 985, true},
		"extra, partial":            {other, func(*nowpayments.Payment) {}, false, topupExtraPartial, 985, true},
		"extra, full":               {other, func(p *nowpayments.Payment) { p.Status, p.ActuallyPaid = "finished", "20.3" }, false, topupExtraFull, 2000, true},
		"extra, still confirming":   {other, func(p *nowpayments.Payment) { p.Status = "confirming" }, false, "", 0, false},
		"less than a cent":          {open, func(p *nowpayments.Payment) { p.ActuallyPaid = "0.005" }, false, topupTooSmall, 0, false},
		"late, less than a cent":    {open, func(p *nowpayments.Payment) { p.Status, p.ActuallyPaid = "expired", "0.005" }, false, topupTooSmall, 0, false},
		"extra dust":                {other, func(p *nowpayments.Payment) { p.ActuallyPaid = "0.0001" }, false, "", 0, false},
		"surplus only":              {own, func(p *nowpayments.Payment) { p.Status, p.ActuallyPaid = "finished", "25" }, false, topupOverpaid, 463, true},
		"surplus under a cent":      {own, func(p *nowpayments.Payment) { p.Status, p.ActuallyPaid = "finished", "20.301" }, false, "", 0, false},
		"credited exactly":          {own, func(p *nowpayments.Payment) { p.Status, p.ActuallyPaid = "finished", "20.3" }, false, "", 0, false},
		"held after a refund":       {open, func(p *nowpayments.Payment) { p.Status, p.ActuallyPaid = "finished", "20.3" }, false, topupFull, 2000, true},
		"refunded after credit":     {own, func(p *nowpayments.Payment) { p.Status = "refunded" }, true, topupRefunded, 2000, false},
		"refunded before credit":    {open, func(p *nowpayments.Payment) { p.Status = "refunded" }, true, topupRefundedUnpaid, 985, false},
		"no usable amount":          {open, func(p *nowpayments.Payment) { p.ActuallyPaid = "0" }, false, topupUnknown, 0, false},
		"no quote":                  {open, func(p *nowpayments.Payment) { p.PayAmount = "0" }, false, topupUnknown, 0, false},
		"another price":             {open, func(p *nowpayments.Payment) { p.PriceAmount = "2000" }, false, topupUnknown, 0, false},
		"another invoice":           {open, func(p *nowpayments.Payment) { p.InvoiceID = "2" }, false, topupUnknown, 0, false},
		"another currency":          {open, func(p *nowpayments.Payment) { p.PriceCurrency = "eur" }, false, topupUnknown, 0, false},
		"no network":                {open, func(p *nowpayments.Payment) { p.Network = "" }, false, topupUnknown, 0, false},
		"beyond the wallet limit":   {open, func(p *nowpayments.Payment) { p.ActuallyPaid = "999999999999999" }, false, topupUnknown, 0, false},
		"nothing sent yet":          {open, func(p *nowpayments.Payment) { p.Status, p.ActuallyPaid = "waiting", "0" }, false, "", 0, false},
	} {
		p := base
		c.edit(&p)
		kind, value, creditable := reviewTopupPayment(c.row, p, c.refunded)
		if kind != c.kind || value != c.value || creditable != c.credit {
			t.Errorf("%s: %q %d %v", name, kind, value, creditable)
		}
	}
	// A later report that contradicts the credited top-up is not worth a surplus.
	for name, edit := range map[string]func(*nowpayments.Payment){
		"price":    func(p *nowpayments.Payment) { p.PriceAmount, p.PayAmount = "2", "2" },
		"currency": func(p *nowpayments.Payment) { p.PriceCurrency = "eur" },
		"invoice":  func(p *nowpayments.Payment) { p.InvoiceID = "2" },
		"network":  func(p *nowpayments.Payment) { p.Network = "" },
	} {
		p := base
		p.Status, p.ActuallyPaid = "finished", "25"
		edit(&p)
		if kind, value, creditable := reviewTopupPayment(own, p, false); kind != topupUnknown || value != 0 || creditable {
			t.Errorf("surplus with another %s: %q %d %v", name, kind, value, creditable)
		}
	}
	terms := open
	terms.state = "terms_review"
	if kind, _, _ := reviewTopupPayment(terms, base, false); kind != "" {
		t.Error("a top-up with disputed invoice terms offered a credit")
	}
}

func TestTopupCreditGrowthAndCustomerNotice(t *testing.T) {
	t.Parallel()
	p := nowpayments.Payment{PayAmount: "20", ActuallyPaid: "25"}
	if !(topupCredit{kind: topupPartial, amount: "1000"}).grown(2000, p) || (topupCredit{kind: topupOverpaid, amount: "500"}).grown(2000, p) || (topupCredit{kind: topupPartial, amount: "2500"}).grown(2000, p) {
		t.Fatal("growth after a staff credit misread")
	}
	waiting := TopupPayment{Kind: topupExtraFull, ValueMinor: "2000", Creditable: true, PaymentID: "private-id"}
	done := TopupPayment{Kind: topupPartial, ValueMinor: "985", Credit: &TopupPaymentCredit{Reason: "private reason", Staff: "private name"}}
	if n := (topupReview{payments: []TopupPayment{waiting, done}}).notice(); n.Kind != topupExtraFull || n.Credited {
		t.Fatal("waiting money hidden", n)
	}
	n := (topupReview{payments: []TopupPayment{done}}).notice()
	raw, err := json.Marshal(n)
	if err != nil || !n.Credited || strings.Contains(string(raw), "private") {
		t.Fatal(string(raw), err)
	}
	if n := (topupReview{payments: []TopupPayment{{Kind: topupTooSmall, ValueMinor: "0"}}}).notice(); n != nil {
		t.Fatal("money that can't be credited must not look credited or waiting", n)
	}
	if (topupReview{}).notice() != nil {
		t.Fatal("an ordinary top-up has no notice")
	}
}
