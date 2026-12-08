package catalog

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

// Register attaches catalog handlers to the application's authenticated transport.
func (s *Store) Register(mux *http.ServeMux) {
	routes := map[string]struct {
		capability string
		endpoint   func(http.ResponseWriter, *http.Request, *identity.Principal) error
	}{
		"GET /api/v1/admin/catalog/coupons":                      {"admin", s.listCoupons},
		"POST /api/v1/admin/catalog/coupons":                     {"admin", s.saveCoupon},
		"POST /api/v1/admin/catalog/coupons/{id}/save":           {"admin", s.saveCoupon},
		"GET /api/v1/admin/catalog/coupons/{id}/history":         {"admin", s.couponHistory},
		"POST /api/v1/catalog/games/{slug}/discount":             {"", s.checkCoupon},
		"POST /api/v1/catalog/games/{slug}/estimate":             {"", s.estimate(false)},
		"POST /api/v1/admin/catalog/games/{id}/estimate-preview": {"admin", s.estimate(true)},
		"GET /api/v1/catalog/games":                              {"", s.list(false)},
		"GET /api/v1/catalog/games/{slug}":                       {"", s.published},
		"GET /api/v1/catalog/games/{slug}/discovery":             {"", s.discovery},
		"POST /api/v1/catalog/games/{slug}/validate":             {"", s.validate},
		"GET /api/v1/admin/catalog/games":                        {"admin", s.list(true)},
		"POST /api/v1/admin/catalog/games":                       {"admin", s.create},
		"GET /api/v1/admin/catalog/games/{id}":                   {"admin", s.getDraft},
		"POST /api/v1/admin/catalog/games/{id}/validate-preview": {"admin", s.validatePreview},
		"GET /api/v1/admin/catalog/games/{id}/preview":           {"admin", s.preview},
		"GET /api/v1/admin/catalog/games/{id}/history":           {"admin", s.history},
		"POST /api/v1/admin/catalog/games/{id}/{action}":         {"admin", s.mutate},
	}
	for pattern, route := range routes {
		handler := func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
			err := route.endpoint(w, r, p)
			var invalid *Invalid
			if errors.As(err, &invalid) {
				return write(w, http.StatusUnprocessableEntity, map[string]any{"code": "catalog_invalid", "issues": invalid.Issues[:min(len(invalid.Issues), 100)]})
			}
			if errors.Is(err, ErrConflict) {
				return write(w, http.StatusConflict, map[string]string{"code": "catalog_conflict"})
			}
			return err
		}
		switch pattern {
		case "POST /api/v1/catalog/games/{slug}/discount":
			mux.HandleFunc(pattern, s.auth.ProtectRate(route.capability, "coupon-check", 30, time.Minute, handler))
		case "GET /api/v1/catalog/games/{slug}/discovery":
			mux.HandleFunc(pattern, s.auth.ProtectRate(route.capability, "catalog-discovery", 60, time.Minute, handler))
		default:
			mux.HandleFunc(pattern, s.auth.Protect(route.capability, handler))
		}
	}
}

func read(r *http.Request, v any) error {
	if value := r.Header.Get("Content-Type"); value != "application/json" && !strings.HasPrefix(value, "application/json;") {
		return &Invalid{[]Issue{{"request", "Use application/json."}}}
	}
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(v); err != nil {
		return &Invalid{[]Issue{{"request", "Invalid or oversized JSON; unknown properties are not accepted."}}}
	}
	var trailing any
	if err := decoder.Decode(&trailing); !errors.Is(err, io.EOF) {
		return &Invalid{[]Issue{{"request", "Send one JSON document."}}}
	}
	return nil
}
func write(w http.ResponseWriter, status int, v any) error {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	return json.NewEncoder(w).Encode(v)
}
func (s *Store) list(admin bool) func(http.ResponseWriter, *http.Request, *identity.Principal) error {
	return func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
		var result Listing
		var err error
		if admin {
			result, err = s.StaffList(r.Context(), p, StaffFilters{Search: r.URL.Query().Get("search"), State: r.URL.Query().Get("state"), After: r.URL.Query().Get("after")})
		} else {
			result, err = s.List(r.Context(), p, false, r.URL.Query().Get("after"))
		}
		if err != nil {
			return err
		}
		return write(w, http.StatusOK, result)
	}
}
func (s *Store) getDraft(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
	result, err := s.Draft(r.Context(), p, r.PathValue("id"))
	if err != nil {
		return err
	}
	return write(w, http.StatusOK, result)
}
func (s *Store) create(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
	var input struct {
		Slug          string        `json:"slug"`
		Configuration Configuration `json:"configuration"`
	}
	if err := read(r, &input); err != nil {
		return err
	}
	result, err := s.Create(r.Context(), p, input.Slug, input.Configuration)
	if err != nil {
		return err
	}
	return write(w, http.StatusCreated, result)
}
func (s *Store) mutate(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
	var input Change
	if err := read(r, &input); err != nil {
		return err
	}
	result, err := s.Mutate(r.Context(), p, r.PathValue("id"), r.PathValue("action"), input)
	if err != nil {
		return err
	}
	if r.PathValue("action") == "delete" {
		w.WriteHeader(http.StatusNoContent)
		return nil
	}
	return write(w, http.StatusOK, result)
}
func (s *Store) preview(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
	result, issues, err := s.publicationPreview(r.Context(), p, r.PathValue("id"))
	if err != nil {
		return err
	}
	return write(w, http.StatusOK, map[string]any{"draft": result, "issues": issues})
}
func (s *Store) history(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
	before := 0
	if raw := r.URL.Query().Get("before"); raw != "" {
		value, err := strconv.Atoi(raw)
		if err != nil || value < 1 {
			return &Invalid{[]Issue{{"before", "Use a positive revision cursor."}}}
		}
		before = value
	}
	result, err := s.History(r.Context(), p, r.PathValue("id"), before)
	if err != nil {
		return err
	}
	return write(w, http.StatusOK, map[string]any{"releases": result})
}
func (s *Store) published(w http.ResponseWriter, r *http.Request, _ *identity.Principal) error {
	result, err := s.Published(r.Context(), r.PathValue("slug"))
	if err != nil {
		return err
	}
	set, err := discounts.Load(r.Context(), s.client, time.Now())
	if err != nil {
		return err
	}
	// The home loader marks its read with a fixed flag (card #466); hubs and
	// the configurator read the same game without it. A failed count never
	// fails the page.
	if r.URL.Query().Get("from") == "home" {
		_ = s.CountHomeView(r.Context(), result.Slug, HomeViewCeiling) //nolint:errcheck // best-effort rough count; catalog has no logger and the page must not fail on it
	}
	w.Header().Set("Cache-Control", "no-store")
	return write(w, http.StatusOK, PublicView(set, result))
}

func (s *Store) discovery(w http.ResponseWriter, r *http.Request, _ *identity.Principal) error {
	w.Header().Set("Cache-Control", "no-store")
	result, err := s.discoveryProjection(r.Context(), r.PathValue("slug"), time.Now(), r.URL.Query().Get("metrics") != "off")
	if err != nil {
		return err
	}
	return write(w, http.StatusOK, result)
}
func (s *Store) validate(w http.ResponseWriter, r *http.Request, _ *identity.Principal) error {
	var input struct {
		ReleaseID string  `json:"release_id"`
		Service   string  `json:"service"`
		Stage     string  `json:"stage"`
		Package   string  `json:"package"`
		Variant   string  `json:"variant"`
		Answers   Answers `json:"answers"`
	}
	if err := read(r, &input); err != nil {
		return err
	}
	release, err := s.Published(r.Context(), r.PathValue("slug"))
	if err != nil {
		return err
	}
	if input.ReleaseID != release.ID || !Available(release.Configuration, release.Paused, "boost") {
		return ErrConflict
	}
	// Anonymous catalog validation never collects post-payment identifiers or secrets.
	if input.Stage != "estimate" && input.Stage != "order" {
		return &Invalid{[]Issue{{"stage", "Use estimate or order validation for catalog browsing."}}}
	}
	var variant *Variant
	if input.Package != "" || input.Variant != "" {
		i := slices.IndexFunc(release.Configuration.Packages, func(pack Package) bool { return pack.Key == input.Package && pack.Service == input.Service })
		if i < 0 {
			return &Invalid{[]Issue{{"package", "Choose an available package."}}}
		}
		pack := release.Configuration.Packages[i]
		j := slices.IndexFunc(pack.Variants, func(v Variant) bool { return v.Key == input.Variant })
		if j < 0 {
			return &Invalid{[]Issue{{"variant", "Choose an available variant."}}}
		}
		variant = &pack.Variants[j]
		if variant.Capacity != nil && *variant.Capacity == 0 {
			return &Invalid{[]Issue{{"capacity", "This package is currently unavailable."}}}
		}
	}
	result := ValidateNewAnswers(release.Configuration, input.Service, input.Stage, input.Answers, variant)
	return write(w, http.StatusOK, result)
}

func (s *Store) validatePreview(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
	var input struct {
		ReleaseID string  `json:"release_id"`
		Service   string  `json:"service"`
		Stage     string  `json:"stage"`
		Package   string  `json:"package"`
		Variant   string  `json:"variant"`
		Answers   Answers `json:"answers"`
	}
	if err := read(r, &input); err != nil {
		return err
	}
	draft, err := s.Draft(r.Context(), p, r.PathValue("id"))
	if err != nil {
		return err
	}
	if input.ReleaseID != strconv.Itoa(draft.Revision) {
		return ErrConflict
	}
	c := draft.Configuration
	c.Reviewed = true
	if issues := previewIssues(c); len(issues) > 0 {
		return &Invalid{issues}
	}
	return write(w, http.StatusOK, ValidateNewAnswers(c, input.Service, input.Stage, input.Answers, nil))
}

func (s *Store) estimate(preview bool) func(http.ResponseWriter, *http.Request, *identity.Principal) error {
	return func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
		var input struct {
			ReleaseID     string         `json:"release_id"`
			Service       string         `json:"service"`
			Answers       Answers        `json:"answers"`
			Configuration *Configuration `json:"configuration,omitempty"`
		}
		if err := read(r, &input); err != nil {
			return err
		}
		if !preview && input.Configuration != nil {
			return &Invalid{[]Issue{{"configuration", "Working configurations are only accepted in the private administrator preview."}}}
		}
		var release Release
		if preview {
			draft, err := s.Draft(r.Context(), p, r.PathValue("id"))
			if err != nil {
				return err
			}
			if input.ReleaseID != strconv.Itoa(draft.Revision) {
				return ErrConflict
			}
			release = Release{ID: input.ReleaseID, Version: draft.Revision, Configuration: draft.Configuration}
			if input.Configuration != nil {
				release.Configuration = *input.Configuration
			}
			c := release.Configuration
			c.Reviewed = true
			// Saved expectations may be unfinished during preview; all other publication
			// constraints still apply before evaluating an administrator's working copy.
			issues := previewIssues(c)
			if len(issues) > 0 {
				return &Invalid{issues}
			}
		} else {
			var err error
			release, err = s.Published(r.Context(), r.PathValue("slug"))
			if err != nil {
				return err
			}
			if release.ID != input.ReleaseID || !Available(release.Configuration, release.Paused, "boost") {
				return ErrConflict
			}
		}
		result := CalculateNew(release, input.Service, input.Answers, time.Now())
		if !preview {
			if err := s.estimateSale(r.Context(), release, input.Service, &result); err != nil {
				return err
			}
		}
		return write(w, http.StatusOK, result)
	}
}

func previewIssues(c Configuration) []Issue {
	return slices.DeleteFunc(ValidateConfiguration(c, true), func(i Issue) bool { return strings.Contains(i.Path, ".pricing.cases") })
}
