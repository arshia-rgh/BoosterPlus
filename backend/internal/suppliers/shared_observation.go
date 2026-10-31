package suppliers

import "context"

type sharedObservationKey struct{}

// WithSharedObservation marks a background price and availability check.
// Suppliers may then answer from one recent account and catalog read shared
// by the whole pass instead of reading again for every product. Checkout
// quotes and purchases never carry the marker and always read fresh.
func WithSharedObservation(ctx context.Context) context.Context {
	return context.WithValue(ctx, sharedObservationKey{}, true)
}

// SharedObservation reports whether ctx belongs to a background check.
func SharedObservation(ctx context.Context) bool {
	shared, ok := ctx.Value(sharedObservationKey{}).(bool)
	return ok && shared
}
