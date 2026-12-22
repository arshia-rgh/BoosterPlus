package identity

import (
	"context"
	"strings"
)

// Session device labels (card #564, owner 21 December 2026): only a closed-set
// browser family and OS family are kept on the session row. The raw
// User-Agent is reduced here and is never stored, logged or audited.

// userAgentLimit bounds how much of the header is read; family tokens sit near
// the start of every real User-Agent.
const userAgentLimit = 512

type device struct{ browser, os string }

type deviceKey struct{}

// withDevice keeps only the derived families in the request context, so every
// session issuer (email, Google, MFA re-issue) can label the session without
// a wider signature.
func withDevice(ctx context.Context, userAgent string) context.Context {
	return context.WithValue(ctx, deviceKey{}, deviceFamilies(userAgent))
}

func deviceFrom(ctx context.Context) device {
	if value, ok := ctx.Value(deviceKey{}).(device); ok {
		return value
	}
	return device{}
}

// deviceFamilies maps a User-Agent to one browser family and one OS family.
// Order matters: browsers built on Chromium or WebKit also claim Chrome or
// Safari, and iPhone/iPad/Android also claim other systems. An empty header
// gives empty families (unknown); anything unrecognised is "Other".
func deviceFamilies(userAgent string) device {
	if len(userAgent) > userAgentLimit {
		userAgent = userAgent[:userAgentLimit]
	}
	userAgent = strings.TrimSpace(userAgent)
	if userAgent == "" {
		return device{}
	}
	has := func(tokens ...string) bool {
		for _, token := range tokens {
			if strings.Contains(userAgent, token) {
				return true
			}
		}
		return false
	}
	result := device{browser: "Other", os: "Other"}
	switch {
	case has("Edg/", "EdgA/", "EdgiOS/", "Edge/"):
		result.browser = "Edge"
	case has("OPR/", "OPiOS/", "Opera"):
		result.browser = "Opera"
	case has("SamsungBrowser/"):
		result.browser = "Samsung Internet"
	case has("Firefox/", "FxiOS/"):
		result.browser = "Firefox"
	case has("Chrome/", "CriOS/", "Chromium/"):
		result.browser = "Chrome"
	case has("Safari/") && has("Version/"):
		result.browser = "Safari"
	}
	switch {
	case has("iPad"):
		result.os = "iPadOS"
	case has("iPhone", "iPod"):
		result.os = "iOS"
	case has("Android"):
		result.os = "Android"
	case has("CrOS"):
		result.os = "ChromeOS"
	case has("Windows"):
		result.os = "Windows"
	case has("Macintosh", "Mac OS X"):
		result.os = "macOS"
	case has("Linux", "X11"):
		result.os = "Linux"
	}
	return result
}
