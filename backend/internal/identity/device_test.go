package identity

import (
	"context"
	"strings"
	"testing"
)

func TestDeviceFamilies(t *testing.T) {
	t.Parallel()
	for _, tc := range []struct{ name, ua, browser, os string }{
		{"empty", "", "", ""},
		{"blank", "   ", "", ""},
		{"chrome mac", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", "Chrome", "macOS"},
		{"safari mac", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15", "Safari", "macOS"},
		{"safari iphone", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1", "Safari", "iOS"},
		{"safari ipad", "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1", "Safari", "iPadOS"},
		{"chrome ios", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1", "Chrome", "iOS"},
		{"firefox ios", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/132.0 Mobile/15E148 Safari/605.1.15", "Firefox", "iOS"},
		{"edge windows", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0", "Edge", "Windows"},
		{"opera windows", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 OPR/115.0.0.0", "Opera", "Windows"},
		{"firefox linux", "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0", "Firefox", "Linux"},
		{"chrome android", "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36", "Chrome", "Android"},
		{"samsung android", "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36", "Samsung Internet", "Android"},
		{"chrome chromeos", "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", "Chrome", "ChromeOS"},
		{"unknown client", "curl/8.7.1", "Other", "Other"},
		{"android webview without version", "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36", "Other", "Android"},
		// Tokens past the bound are never read.
		{"bounded", strings.Repeat("x", userAgentLimit) + " Chrome/131 Windows", "Other", "Other"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			got := deviceFamilies(tc.ua)
			if got.browser != tc.browser || got.os != tc.os {
				t.Fatalf("deviceFamilies(%q) = %q, %q; want %q, %q", tc.ua, got.browser, got.os, tc.browser, tc.os)
			}
		})
	}
}

func TestDeviceContextKeepsOnlyFamilies(t *testing.T) {
	t.Parallel()
	if got := deviceFrom(context.Background()); got != (device{}) {
		t.Fatalf("no request device = %+v", got)
	}
	got := deviceFrom(withDevice(context.Background(), "Mozilla/5.0 (Windows NT 10.0) Firefox/133.0"))
	if got != (device{browser: "Firefox", os: "Windows"}) {
		t.Fatalf("request device = %+v", got)
	}
}
