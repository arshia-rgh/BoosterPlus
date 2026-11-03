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
	case "wallet_conversions":
		// The immutable proposal event supplies a UUID cursor for each version.
		query = "SELECT e.id,c.proposed_at,JSON_OBJECT('transfer_id',c.transfer_id,'version',c.version,'original_amount',c.original_amount,'currency',c.currency,'network',c.network,'amount_minor',CAST(c.amount_minor AS CHAR),'terms',c.terms,'accepted_at',c.accepted_at) FROM wallet_conversions c JOIN money_transfers m ON m.id=c.transfer_id JOIN transfer_events e ON e.transfer_id=c.transfer_id AND e.version=c.version AND e.action='wallet_conversion_offered' WHERE m.user_id=? AND e.id>? ORDER BY e.id LIMIT 101"
	case "wallet_entries":
		query = "SELECT id,created_at,JSON_OBJECT('kind',kind,'reference_id',reference_id,'available_delta',CAST(available_delta AS CHAR),'held_delta',CAST(held_delta AS CHAR)) FROM wallet_entries WHERE user_id=? AND id>? ORDER BY id LIMIT 101"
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
