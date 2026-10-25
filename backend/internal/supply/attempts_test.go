package supply

import (
	"bytes"
	"encoding/json"
	"testing"
)

func TestDiagnosticResponseRemainsCompleteUnlessAboveProtectedBound(t *testing.T) {
	raw := []byte(`{"errorCode":"REGION_RESTRICTED","errorMessage":"synthetic region failure","extra":42}`)
	if !bytes.Equal(diagnosticJSON(raw), raw) {
		t.Fatal("ordinary error changed")
	}
	for _, raw := range [][]byte{bytes.Repeat([]byte{0}, 256<<10), bytes.Repeat([]byte("x"), 512<<10)} {
		result := diagnosticJSON(raw)
		if len(result) > 256<<10 || !json.Valid(result) || !bytes.Contains(result, []byte(`"truncated":true`)) {
			t.Fatal("expanded diagnostic exceeded protected bound or hid truncation")
		}
	}
}
