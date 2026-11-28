package orders

import (
	"context"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
)

// OrderTitle and StaffNames expose unexported projections to external tests,
// which can import the shop and resale packages that themselves import orders.
var OrderTitle = orderTitle

// StaffNamesWithoutStore runs the name projection on a Store with no database.
func StaffNamesWithoutStore(admin bool, rows []*ent.Order, assignments map[string]string) (map[string][2]string, error) {
	names, err := (&Store{}).staffNames(context.Background(), admin, rows, assignments)
	out := map[string][2]string{}
	for id, name := range names {
		out[id] = [2]string{name.customer, name.staff}
	}
	return out, err
}
