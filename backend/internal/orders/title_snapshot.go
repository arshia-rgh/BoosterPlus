package orders

import (
	"context"
	"encoding/json"
	"errors"
	"strings"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
)

// titleSnapshots gives the boost and package rows of an authorized page only
// the part of their catalog snapshot that orderTitle reads: each service's key
// and name, and for packages the package list. A whole snapshot (about 45 KB
// for a real release) is never read to name a list row (card #1056).
//
// The key and name lists come from JSON paths. They line up with the services
// only when every service has both; otherwise that row reads its service list
// itself, so the title is always the one the whole snapshot gives.
func titleSnapshots(ctx context.Context, client *ent.Client, rows []*ent.Order) (result error) {
	byID := map[string]*ent.Order{}
	args := []any{}
	for _, row := range rows {
		if row.Kind != order.KindCustom && row.Kind != order.KindPackage {
			continue
		}
		if byID[row.ID] == nil {
			args = append(args, row.ID)
		}
		byID[row.ID] = row
	}
	if len(args) == 0 {
		return nil
	}
	if len(args) > 50 {
		return ErrConflict
	}
	in := strings.TrimSuffix(strings.Repeat("?,", len(args)), ",")
	query := "SELECT id, JSON_TYPE(JSON_EXTRACT(snapshot,'$.configuration.services')), JSON_LENGTH(snapshot,'$.configuration.services'), " +
		"JSON_EXTRACT(snapshot,'$.configuration.services[*].key'), JSON_EXTRACT(snapshot,'$.configuration.services[*].name'), " +
		"IF(kind='package', JSON_EXTRACT(snapshot,'$.configuration.packages'), NULL) FROM orders WHERE id IN (" + in + ")"
	found, err := client.QueryContext(ctx, query, args...)
	if err != nil {
		return err
	}
	defer func() { result = errors.Join(result, found.Close()) }()
	whole := []any{}
	for found.Next() {
		var id string
		var kind *string
		var length *int64
		var keys, names, packages []byte
		if err = found.Scan(&id, &kind, &length, &keys, &names, &packages); err != nil {
			return err
		}
		row := byID[id]
		if row == nil {
			continue
		}
		conf := map[string]any{}
		if packages != nil {
			var list any
			if err = json.Unmarshal(packages, &list); err != nil {
				return err
			}
			conf["packages"] = list
		}
		if kind != nil && *kind == "ARRAY" && length != nil {
			k, n, e := jsonList(keys)
			if e != nil {
				return e
			}
			v, m, e := jsonList(names)
			if e != nil {
				return e
			}
			if int64(n) == *length && int64(m) == *length {
				services := make([]any, n)
				for i := range services {
					services[i] = map[string]any{"key": k[i], "name": v[i]}
				}
				conf["services"] = services
			} else {
				whole = append(whole, id)
			}
		}
		row.Snapshot = map[string]any{"configuration": conf}
	}
	if err = found.Err(); err != nil {
		return err
	}
	return wholeServices(ctx, client, byID, whole)
}

// wholeServices reads the service list of rows whose services lack a key or a
// name, so their key and name lists do not line up.
func wholeServices(ctx context.Context, client *ent.Client, byID map[string]*ent.Order, ids []any) (result error) {
	if len(ids) == 0 {
		return nil
	}
	in := strings.TrimSuffix(strings.Repeat("?,", len(ids)), ",")
	found, err := client.QueryContext(ctx, "SELECT id, JSON_EXTRACT(snapshot,'$.configuration.services') FROM orders WHERE id IN ("+in+")", ids...)
	if err != nil {
		return err
	}
	defer func() { result = errors.Join(result, found.Close()) }()
	for found.Next() {
		var id string
		var services []byte
		if err = found.Scan(&id, &services); err != nil {
			return err
		}
		var list any
		if err = json.Unmarshal(services, &list); err != nil {
			return err
		}
		if conf, ok := byID[id].Snapshot["configuration"].(map[string]any); ok {
			conf["services"] = list
		}
	}
	return found.Err()
}

// jsonList decodes the values a wildcard path matched: always a list on TiDB,
// NULL when nothing matched. Any other shape counts as not lining up (-1), so
// the row reads its whole service list instead.
func jsonList(raw []byte) ([]any, int, error) {
	if raw == nil {
		return nil, 0, nil
	}
	var value any
	if err := json.Unmarshal(raw, &value); err != nil {
		return nil, 0, err
	}
	if list, ok := value.([]any); ok {
		return list, len(list), nil
	}
	return nil, -1, nil
}
