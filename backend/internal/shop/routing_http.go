package shop

import (
	"net/http"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func (s *Store) routingCatalogHTTP(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
	out, err := s.RoutingCatalog(r.Context(), p, r.PathValue("id"))
	if err != nil {
		return err
	}
	return write(w, http.StatusOK, out)
}
func (s *Store) routingSourceHTTP(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
	q := r.URL.Query()
	out, err := s.RoutingSource(r.Context(), p, r.PathValue("id"), RoutingSourceReview{Connection: suppliers.Connection(q.Get("connection")), ProductID: q.Get("product"), OfferID: q.Get("offer")})
	if err != nil {
		return err
	}
	return write(w, http.StatusOK, out)
}
func (s *Store) routingSaveHTTP(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
	r.Body = http.MaxBytesReader(w, r.Body, 128<<10)
	var input RoutingDraftInput
	if err := read(r, &input); err != nil {
		return err
	}
	if _, err := s.SaveRoutingDraft(r.Context(), p, r.PathValue("id"), input); err != nil {
		return err
	}
	return s.routingCatalogHTTP(w, r, p)
}
func (s *Store) routingAdoptHTTP(w http.ResponseWriter, r *http.Request, p *identity.Principal) error {
	r.Body = http.MaxBytesReader(w, r.Body, 1024)
	var input RoutingAdoption
	if err := read(r, &input); err != nil {
		return err
	}
	out, err := s.AdoptRoutingDraft(r.Context(), p, r.PathValue("id"), input)
	if err != nil {
		return err
	}
	return write(w, http.StatusOK, out)
}
