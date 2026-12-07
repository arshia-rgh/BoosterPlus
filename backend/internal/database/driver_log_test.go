package database_test

import (
	"bytes"
	"encoding/json"
	"log"
	"log/slog"
	"net"
	"os"
	"strings"
	"testing"

	"github.com/go-sql-driver/mysql"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
)

// A server that drops the connection makes the driver log a packet error; it
// must arrive as one JSON line, not plain stderr text.
func TestDriverMessagesAreStructured(t *testing.T) {
	var logs bytes.Buffer
	if err := database.LogDriverTo(slog.New(slog.NewJSONHandler(&logs, nil))); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if err := mysql.SetLogger(log.New(os.Stderr, "[mysql] ", log.Ldate|log.Ltime)); err != nil {
			t.Error(err)
		}
	})
	listener, err := (&net.ListenConfig{}).Listen(t.Context(), "tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if closeErr := listener.Close(); closeErr != nil {
			t.Error(closeErr)
		}
	})
	go func() {
		if conn, acceptErr := listener.Accept(); acceptErr == nil {
			if closeErr := conn.Close(); closeErr != nil {
				t.Error(closeErr)
			}
		}
	}()
	cfg := mysql.NewConfig()
	cfg.Net, cfg.Addr, cfg.Passwd = "tcp", listener.Addr().String(), "private-test-value"
	connector, err := mysql.NewConnector(cfg)
	if err != nil {
		t.Fatal(err)
	}
	if conn, connectErr := connector.Connect(t.Context()); connectErr == nil {
		t.Fatal("dropped connection accepted", conn.Close())
	}
	line := strings.TrimSpace(logs.String())
	row := map[string]any{}
	if err = json.Unmarshal([]byte(line), &row); err != nil || row["level"] != "ERROR" || strings.Contains(line, "private-test-value") {
		t.Fatal(err, line)
	}
}
