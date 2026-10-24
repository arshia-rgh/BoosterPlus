package discountmanager

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"
	"strings"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

// Effective is the discount a product editor row shows for one item.
type Effective struct {
	Target      TargetView          `json:"target"`
	Price       discounts.PriceView `json:"price"`
	Discount    *View               `json:"discount,omitempty"`
	FloorReason string              `json:"floor_reason,omitempty"`
	Configured  int                 `json:"configured_percent,omitempty"`
}

// TargetPage is one page of the item picker.
type TargetPage struct {
	Items []TargetView `json:"items"`
	Next  string       `json:"next"`
}

func findItem(items []item, kind, ref string) *item {
	for i := range items {
		if items[i].Line.Target.Kind == kind && items[i].Line.Target.Ref() == ref {
			return &items[i]
		}
	}
	return nil
}

// EffectiveFor returns the live winning discount and customer price of one item.
func (s *Store) EffectiveFor(ctx context.Context, p *identity.Principal, kind, ref string) (out Effective, err error) {
	category := discounts.Target{Kind: kind}.Category()
	if category == "" || len(ref) > 120 {
		return out, discounts.ErrInvalid
	}
	err = s.auth.StaffTransaction(ctx, p, false, func(tx *ent.Tx, _ *identity.Principal) error {
		items, e := inventory(ctx, tx.Client(), map[string]bool{category: true}, nil)
		if e != nil {
			return e
		}
		found := findItem(items, kind, ref)
		if found == nil {
			return &ent.NotFoundError{}
		}
		out.Target = found.view()
		set, e := discounts.Load(ctx, tx.Client(), s.instant())
		if e != nil {
			return e
		}
		if !found.Priced {
			percent, rule := set.BestPercent(found.Line.Target)
			if rule != nil {
				row, getErr := tx.Discount.Get(ctx, rule.ID)
				if getErr != nil {
					return getErr
				}
				view, viewErr := s.view(row, map[string]string{})
				if viewErr != nil {
					return viewErr
				}
				out.Discount, out.Configured = &view, percent
			}
			return nil
		}
		if found.Unavailable != "" {
			out.Price = discounts.Plain(found.Currency, found.Line.Original)
			return nil
		}
		best := set.Best(found.Line, "")
		out.Price = discounts.View(found.Currency, found.Line.Original, best)
		if best != nil {
			row, getErr := tx.Discount.Get(ctx, best.Rule.ID)
			if getErr != nil {
				return getErr
			}
			view, viewErr := s.view(row, map[string]string{})
			if viewErr != nil {
				return viewErr
			}
			out.Discount, out.FloorReason, out.Configured = &view, best.Outcome.FloorReason, best.Rule.Definition.Percent
		}
		return nil
	})
	return out, err
}

// Targets lists selectable items of one kind, optionally by game and search.
func (s *Store) Targets(ctx context.Context, p *identity.Principal, kind, gameID, search, after string) (out TargetPage, err error) {
	out.Items = []TargetView{}
	category := discounts.Target{Kind: kind}.Category()
	if category == "" || gameID != "" && !validID(gameID) || len(search) > 80 {
		return out, discounts.ErrInvalid
	}
	offset := 0
	if after != "" {
		if offset, err = strconv.Atoi(after); err != nil || offset < 0 || offset > maxItems {
			return out, discounts.ErrInvalid
		}
	}
	err = s.auth.StaffTransaction(ctx, p, false, func(tx *ent.Tx, _ *identity.Principal) error {
		games := map[string]bool{}
		if gameID != "" {
			games[gameID] = true
		}
		items, e := inventory(ctx, tx.Client(), map[string]bool{category: true}, games)
		if e != nil {
			return e
		}
		needle := strings.ToLower(strings.TrimSpace(search))
		seen := map[discounts.Target]bool{}
		matched := []TargetView{}
		for _, entry := range items {
			// Packages list once; every variant shares the package discount.
			if entry.Line.Target.Kind != kind || seen[entry.Line.Target] {
				continue
			}
			if needle != "" && !strings.Contains(strings.ToLower(entry.Title+" "+entry.GameName), needle) {
				continue
			}
			seen[entry.Line.Target] = true
			view := entry.view()
			if kind == discounts.KindPackage {
				view.Title, _, _ = strings.Cut(view.Title, " · ")
			}
			matched = append(matched, view)
		}
		if offset > len(matched) {
			offset = len(matched)
		}
		page := matched[offset:]
		if len(page) > 50 {
			page = page[:50]
			out.Next = strconv.Itoa(offset + 50)
		}
		out.Items = append(out.Items, page...)
		return nil
	})
	return out, err
}

type endpoint func(http.ResponseWriter, *http.Request, *identity.Principal) error

// Register attaches the staff discount manager.
func (s *Store) Register(mux *http.ServeMux) {
	routes := map[string]endpoint{
		"GET /api/v1/admin/discounts": func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
			q := r.URL.Query()
			tab := q.Get("tab")
			if tab == "" {
				tab = "active"
			}
			out, e := s.List(r.Context(), p, tab, q.Get("category"), q.Get("after"))
			return respond(w, out, e)
		},
		"GET /api/v1/admin/discounts/effective": func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
			out, e := s.EffectiveFor(r.Context(), p, r.URL.Query().Get("kind"), r.URL.Query().Get("ref"))
			return respond(w, out, e)
		},
		"GET /api/v1/admin/discounts/targets": func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
			q := r.URL.Query()
			out, e := s.Targets(r.Context(), p, q.Get("kind"), q.Get("game"), q.Get("search"), q.Get("after"))
			return respond(w, out, e)
		},
		"POST /api/v1/admin/discounts/preview": func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
			var in PreviewInput
			if e := read(r, &in); e != nil {
				return e
			}
			out, e := s.Preview(r.Context(), p, in)
			return respond(w, out, e)
		},
		"POST /api/v1/admin/discounts": func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
			var in CreateInput
			if e := read(r, &in); e != nil {
				return e
			}
			out, e := s.Create(r.Context(), p, in)
			return respond(w, out, e)
		},
		"GET /api/v1/admin/discounts/{id}": func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
			out, e := s.Get(r.Context(), p, r.PathValue("id"))
			return respond(w, out, e)
		},
		"GET /api/v1/admin/discounts/{id}/history": func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
			before := 0
			if raw := r.URL.Query().Get("before"); raw != "" {
				value, e := strconv.Atoi(raw)
				if e != nil {
					return discounts.ErrInvalid
				}
				before = value
			}
			out, e := s.History(r.Context(), p, r.PathValue("id"), before)
			return respond(w, map[string]any{"revisions": out}, e)
		},
		"POST /api/v1/admin/discounts/{id}/save": func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
			var in SaveInput
			if e := read(r, &in); e != nil {
				return e
			}
			out, e := s.Save(r.Context(), p, r.PathValue("id"), in)
			return respond(w, out, e)
		},
		"POST /api/v1/admin/discounts/{id}/{action}": func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
			var in ActionInput
			if e := read(r, &in); e != nil {
				return e
			}
			out, e := s.Act(r.Context(), p, r.PathValue("id"), r.PathValue("action"), in)
			return respond(w, out, e)
		},
	}
	for pattern, next := range routes {
		mux.HandleFunc(pattern, s.auth.Protect("admin", handle(next)))
	}
}

func handle(next endpoint) endpoint {
	return func(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Robots-Tag", "noindex, nofollow")
		err := next(w, r, p)
		var invalid *discounts.Invalid
		switch {
		case err == nil:
			return nil
		case ent.IsNotFound(err):
			return write(w, http.StatusNotFound, map[string]string{"code": "discount_not_found"})
		case errors.As(err, &invalid):
			return write(w, http.StatusUnprocessableEntity, map[string]any{"code": "discount_invalid", "issues": invalid.Issues})
		case errors.Is(err, discounts.ErrInvalid):
			return write(w, http.StatusUnprocessableEntity, map[string]string{"code": "discount_invalid"})
		case errors.Is(err, discounts.ErrConflict):
			return write(w, http.StatusConflict, map[string]string{"code": "discount_conflict"})
		default:
			return err
		}
	}
}

func respond(w http.ResponseWriter, value any, err error) error {
	if err != nil {
		return err
	}
	return write(w, http.StatusOK, value)
}

func read(r *http.Request, v any) error {
	if c := r.Header.Get("Content-Type"); c != "application/json" && !strings.HasPrefix(c, "application/json;") {
		return discounts.ErrInvalid
	}
	d := json.NewDecoder(r.Body)
	d.DisallowUnknownFields()
	if e := d.Decode(v); e != nil {
		return discounts.ErrInvalid
	}
	var extra any
	if e := d.Decode(&extra); !errors.Is(e, io.EOF) {
		return discounts.ErrInvalid
	}
	return nil
}

func write(w http.ResponseWriter, status int, v any) error {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	return json.NewEncoder(w).Encode(v)
}
