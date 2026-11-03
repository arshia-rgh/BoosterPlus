package privacy

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
)

// Customer exports omit staff identity, merchant references and reconciliation
// data. Stable row IDs allow the existing export cursor to page each category.
func exportWallet(ctx context.Context, tx *ent.Tx, user, section, after string) (out []map[string]any, err error) {
	var query string
	switch section {
	case "wallet_grants":
		query = "SELECT id,created_at,JSON_OBJECT('amount_minor',CAST(amount_minor AS CHAR),'remaining_minor',CAST(available_minor AS CHAR),'category_mask',category_mask,'customer_message',customer_message) FROM wallet_grants WHERE user_id=? AND id>? ORDER BY id LIMIT 101"
	case "booster_agreements":
		query = "SELECT g.id,g.created_at,JSON_OBJECT('assignment_id',g.assignment_id,'order_id',a.order_id,'revision',g.revision,'replaces_id',g.replaces_id,'state',g.state,'net_minor',CAST(g.net_minor AS CHAR),'terms',g.terms,'accepted_at',g.accepted_at) FROM booster_pay_agreements g JOIN booster_pay_assignments a ON a.id=g.assignment_id WHERE a.booster_id=? AND g.id>? ORDER BY g.id LIMIT 101"
	case "booster_releases":
		query = "SELECT r.assignment_id,r.released_at,JSON_OBJECT('agreement_id',r.agreement_id,'net_minor',CAST(r.net_minor AS CHAR)) FROM booster_pay_releases r JOIN booster_pay_assignments a ON a.id=r.assignment_id WHERE a.booster_id=? AND r.assignment_id>? ORDER BY r.assignment_id LIMIT 101"
	case "booster_pay_events":
		query = "SELECT e.id,e.created_at,JSON_OBJECT('assignment_id',e.assignment_id,'agreement_id',e.agreement_id,'action',e.action) FROM booster_pay_events e JOIN booster_pay_assignments a ON a.id=e.assignment_id WHERE a.booster_id=? AND e.id>? ORDER BY e.id LIMIT 101"
	case "seller_settlements":
		query = "SELECT s.id,s.created_at,JSON_OBJECT('transfer_id',s.transfer_id,'seller_offer_id',s.seller_offer_id,'original_minor',CAST(s.original_minor AS CHAR),'payable_minor',CAST(s.payable_minor AS CHAR),'decision',s.decision) FROM seller_wallet_settlements s JOIN money_transfers m ON m.id=s.transfer_id WHERE m.user_id=? AND s.id>? ORDER BY s.id LIMIT 101"
	case "wallet_conversions":
		// The immutable proposal event supplies a UUID cursor for each version.
		query = "SELECT e.id,c.proposed_at,JSON_OBJECT('transfer_id',c.transfer_id,'version',c.version,'original_amount',c.original_amount,'currency',c.currency,'network',c.network,'amount_minor',CAST(c.amount_minor AS CHAR),'terms',c.terms,'accepted_at',c.accepted_at) FROM wallet_conversions c JOIN money_transfers m ON m.id=c.transfer_id JOIN transfer_events e ON e.transfer_id=c.transfer_id AND e.version=c.version AND e.action='wallet_conversion_offered' WHERE m.user_id=? AND e.id>? ORDER BY e.id LIMIT 101"
	case "wallet_entries":
		query = "SELECT e.id,e.created_at,JSON_OBJECT('kind',e.kind,'reference_id',e.reference_id,'order_id',e.order_id,'available_delta',CAST(e.available_delta AS CHAR),'held_delta',CAST(e.held_delta AS CHAR),'promo_delta',CAST(e.promo_delta AS CHAR),'cash_after_minor',CAST(e.cash_after_minor AS CHAR),'held_after_minor',CAST(e.held_after_minor AS CHAR),'promo_after_minor',CAST(e.promo_after_minor AS CHAR),'sources',COALESCE((SELECT JSON_ARRAYAGG(JSON_OBJECT('source_key',s.source_key,'amount_delta',CAST(s.amount_delta AS CHAR),'ordinal',s.ordinal)) FROM wallet_entry_sources s WHERE s.entry_id=e.id AND s.user_id=e.user_id),JSON_ARRAY())) FROM wallet_entries e WHERE e.user_id=? AND e.id>? ORDER BY e.id LIMIT 101"
	case "wallet_topups":
		query = "SELECT id,created_at,JSON_OBJECT('amount_minor',CAST(amount_minor AS CHAR),'state',state,'rate_mode',rate_mode,'fee_mode',fee_mode) FROM wallet_topups WHERE user_id=? AND id>? ORDER BY id LIMIT 101"
	case "wallet_withdrawals":
		query = "SELECT id,created_at,JSON_OBJECT('amount_minor',CAST(amount_minor AS CHAR),'currency',currency,'network',network,'address',address,'memo',memo,'state',state,'transaction_hash',transaction_hash,'sent_at',sent_at,'reason',reason) FROM wallet_withdrawals WHERE user_id=? AND id>? ORDER BY id LIMIT 101"
	default:
		return nil, ErrInvalid
	}
	rows, err := tx.QueryContext(ctx, query, user, after)
	if err != nil {
		return nil, err
	}
	defer func() { err = errors.Join(err, rows.Close()) }()
	out = []map[string]any{}
	for rows.Next() {
		var id string
		var created time.Time
		var raw []byte
		if err = rows.Scan(&id, &created, &raw); err != nil {
			return nil, err
		}
		var data map[string]any
		if err = json.Unmarshal(raw, &data); err != nil {
			return nil, err
		}
		data["id"], data["created_at"] = id, created
		out = append(out, data)
	}
	return out, rows.Err()
}
