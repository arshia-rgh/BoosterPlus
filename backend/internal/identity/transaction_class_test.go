package identity

import (
	"context"
	"database/sql"
	"database/sql/driver"
	"errors"
	"strconv"
	"testing"

	"entgo.io/ent/dialect"
	entsql "entgo.io/ent/dialect/sql"
	"github.com/go-sql-driver/mysql"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/httpapi"
)

// txOnly is a database/sql driver whose transactions always begin and end cleanly.
type txOnly struct{}

func (txOnly) Open(string) (driver.Conn, error)                             { return txOnly{}, nil }
func (txOnly) Prepare(string) (driver.Stmt, error)                          { return nil, errors.New("not supported") }
func (txOnly) Close() error                                                 { return nil }
func (txOnly) Begin() (driver.Tx, error)                                    { return txOnly{}, nil }
func (txOnly) BeginTx(context.Context, driver.TxOptions) (driver.Tx, error) { return txOnly{}, nil }
func (txOnly) Commit() error                                                { return nil }
func (txOnly) Rollback() error                                              { return nil }

func init() { sql.Register("identity-tx-only", txOnly{}) }

// After the retries run out, the request log must still show which TiDB
// conflict caused the 500 (audit PF3-09), not a generic error type.
func TestTransactionContentionKeepsConflictClass(t *testing.T) {
	db, err := sql.Open("identity-tx-only", "")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if closeErr := db.Close(); closeErr != nil {
			t.Error(closeErr)
		}
	})
	s := &Service{client: ent.NewClient(ent.Driver(entsql.OpenDB(dialect.MySQL, db)))}
	for _, number := range []uint16{9007, 1213} {
		calls := 0
		err = s.transaction(t.Context(), func(*ent.Tx) error {
			calls++
			return &mysql.MySQLError{Number: number, Message: "private-test-value"}
		})
		if want := "mysql_" + strconv.Itoa(int(number)); calls != 3 || httpapi.Class(err) != want {
			t.Fatal(calls, httpapi.Class(err), want)
		}
	}
	err = s.transaction(t.Context(), func(*ent.Tx) error { return ErrConflict })
	if httpapi.Class(err) != "other:*errors.errorString" || !errors.Is(err, ErrConflict) {
		t.Fatal("non-retried failure lost its cause", httpapi.Class(err))
	}
}
