package migrate

import (
	"context"
	"testing"

	"github.com/go-sql-driver/mysql"
	"github.com/pressly/goose/v3"
)

func TestUnchangedRestoresOnlyWhenNothingRan(t *testing.T) {
	t.Parallel()
	partial := func(err error) error { return &goose.PartialError{Err: err} }
	for name, tc := range map[string]struct {
		err      error
		started  int64
		deleted  bool
		restored bool
	}{
		"failed before the first statement":       {context.Canceled, 0, false, true},
		"first statement refused":                 {partial(&mysql.MySQLError{Number: 1062}), 1, false, true},
		"NOT NULL change refused over NULL rows":  {partial(&mysql.MySQLError{Number: 1265}), 1, false, true},
		"first statement interrupted by KILL":     {partial(&mysql.MySQLError{Number: 1317}), 1, false, false},
		"unknown server error":                    {partial(&mysql.MySQLError{Number: 9007}), 1, false, false},
		"client error during the first statement": {partial(context.Canceled), 1, false, false},
		"second statement refused":                {partial(&mysql.MySQLError{Number: 1062}), 2, false, false},
		"version-log delete failed":               {partial(&mysql.MySQLError{Number: 1062}), 1, true, false},
		"cleanup failed after success":            {context.Canceled, 1, true, false},
		"partial error without a counted start":   {partial(&mysql.MySQLError{Number: 1062}), 0, false, false},
	} {
		if got := unchanged(tc.err, tc.started, tc.deleted); got != tc.restored {
			t.Errorf("%s: unchanged = %v", name, got)
		}
	}
}
