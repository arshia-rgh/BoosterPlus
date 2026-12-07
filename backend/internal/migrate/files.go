// Package migrate runs reviewed SQL with durable integrity and exclusivity checks.
package migrate

import (
	"crypto/sha256"
	"errors"
	"fmt"
	"io/fs"
	"regexp"
	"strconv"
	"strings"
)

// File is a reviewed SQL migration and its content digest.
type File struct {
	Version  int64
	Name     string
	Checksum string
	SQL      string
	// ForwardOnly is the refusal reason when the Down body is the SIGNAL marker.
	ForwardOnly string
}

// ScaffoldReason is the placeholder `db migrate create` writes; Load refuses it.
const ScaffoldReason = "replace with the forward-only reason"

// forwardOnlyMarker is the whole Down body of a migration that may never be reversed.
// Existing files keep their bytes (journal checksums), so the SIGNAL statement is the marker.
var (
	forwardOnlyMarker = regexp.MustCompile(`(?i)^SIGNAL\s+SQLSTATE\s+'45000'\s+SET\s+MESSAGE_TEXT\s*=\s*'([^']+)'\s*;$`)
	signalStatement   = regexp.MustCompile(`(?i)\bSIGNAL\s+SQLSTATE\b`)
	// TiDB non-transactional DML can fail partway, which would defeat the journal restore in Runner.applyOne.
	batchStatement = regexp.MustCompile(`(?i)\bBATCH\s+(ON|LIMIT)\b`)
	blockComment   = regexp.MustCompile(`(?s)/\*.*?\*/`)
	// The server runs executable comments, so Load cannot treat them as comments.
	executableComment = regexp.MustCompile(`/\*[!+]|/\*T!`)
)

// Load validates sequential, SQL-only, nontransactional migration files.
func Load(source fs.FS) ([]File, error) {
	names, err := fs.Glob(source, "*.sql")
	if err != nil {
		return nil, fmt.Errorf("list migrations: %w", err)
	}
	if len(names) == 0 {
		return nil, errors.New("no SQL migrations found")
	}
	pattern := regexp.MustCompile(`^([0-9]{6})_[a-z][a-z0-9_]*\.sql$`)
	files := make([]File, 0, len(names))
	for i, name := range names {
		match := pattern.FindStringSubmatch(name)
		if match == nil {
			return nil, fmt.Errorf("invalid migration filename: %s", name)
		}
		version, err := strconv.ParseInt(match[1], 10, 64)
		if err != nil || version != int64(i+1) {
			return nil, fmt.Errorf("migration sequence must be contiguous at %s", name)
		}
		data, err := fs.ReadFile(source, name)
		if err != nil {
			return nil, fmt.Errorf("read migration: %w", err)
		}
		content := string(data)
		if !strings.HasPrefix(content, "-- +goose NO TRANSACTION\n") || strings.Count(content, "-- +goose Up\n") != 1 || strings.Count(content, "-- +goose Down\n") != 1 {
			return nil, fmt.Errorf("migration %s needs NO TRANSACTION, Up, and Down annotations", name)
		}
		up, down, ok := strings.Cut(content, "-- +goose Down\n")
		if !ok || !strings.Contains(up, "-- +goose Up\n") || strings.Contains(content, "-- +goose ENVSUB") {
			return nil, fmt.Errorf("unsafe migration annotations in %s", name)
		}
		forwardOnly, err := downMarker(name, down)
		if err != nil {
			return nil, err
		}
		files = append(files, File{Version: version, Name: name, Checksum: fmt.Sprintf("%x", sha256.Sum256(data)), SQL: content, ForwardOnly: forwardOnly})
	}
	return files, nil
}

// downMarker requires a Down body and returns the forward-only reason when the
// body is exactly the SIGNAL marker. A SIGNAL mixed with other statements is refused.
func downMarker(name, down string) (string, error) {
	if executableComment.MatchString(down) {
		return "", fmt.Errorf("migration %s: executable comments are not allowed in a Down body", name)
	}
	// Keyword checks skip whole-line comments but see block comments, so nothing hides there.
	// A "--" line inside an open block comment is still sent to the server, so it is kept.
	var code []string
	inBlock := false
	for line := range strings.Lines(down) {
		line = strings.TrimSpace(line)
		if !inBlock && (line == "" || strings.HasPrefix(line, "--") || strings.HasPrefix(line, "#")) {
			continue
		}
		code = append(code, line)
		if open := strings.LastIndex(line, "/*"); open >= 0 {
			inBlock = !strings.Contains(line[open:], "*/")
		} else if strings.Contains(line, "*/") {
			inBlock = false
		}
	}
	text := strings.Join(code, "\n")
	if batchStatement.MatchString(text) {
		return "", fmt.Errorf("migration %s: non-transactional BATCH statements are not allowed in a Down body", name)
	}
	var statements []string
	for line := range strings.Lines(blockComment.ReplaceAllString(text, " ")) {
		if line = strings.TrimSpace(line); line != "" {
			statements = append(statements, line)
		}
	}
	if len(statements) == 0 {
		return "", fmt.Errorf("migration %s needs a Down body or the forward-only SIGNAL marker", name)
	}
	body := strings.Join(statements, "\n")
	if match := forwardOnlyMarker.FindStringSubmatch(body); match != nil {
		if match[1] == ScaffoldReason {
			return "", fmt.Errorf("migration %s still has the scaffold's forward-only reason", name)
		}
		return match[1], nil
	}
	if signalStatement.MatchString(text) {
		return "", fmt.Errorf("migration %s: the forward-only marker must be the whole Down body: SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '<reason>';", name)
	}
	return "", nil
}
