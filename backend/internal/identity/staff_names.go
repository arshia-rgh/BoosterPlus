package identity

import (
	"context"
	"strings"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/user"
)

// StaffNames reads the names other staff know a person by, for administrative
// histories only. A deleted account has no name left, and no email is returned.
func StaffNames(ctx context.Context, client *ent.Client, ids ...string) (map[string]string, error) {
	out := map[string]string{}
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := client.User.Query().Where(user.IDIn(ids...)).Select(user.FieldID, user.FieldDisplayName, user.FieldStaffAlias).All(ctx)
	if err != nil {
		return nil, err
	}
	for _, row := range rows {
		name := strings.Join(strings.Fields(row.StaffAlias), " ")
		if name == "" {
			name = strings.Join(strings.Fields(row.DisplayName), " ")
		}
		out[row.ID] = name
	}
	return out, nil
}
