package handlers

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"net/http"
	"strconv"
	"strings"

	"famisoft-calendar/internal/repository"
)

const maxBodyBytes = 64 << 10

type eventsResponse struct {
	Events []repository.Event `json:"events"`
}

func (s *server) listEvents(w http.ResponseWriter, r *http.Request) {
	rng := repository.Range{StartAt: r.URL.Query().Get("start"), EndAt: r.URL.Query().Get("end")}
	events, err := s.repository.ListEvents(r.Context(), rng)
	if err != nil {
		s.internalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, eventsResponse{Events: events})
}

func (s *server) getEvent(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		writeError(w, http.StatusNotFound, repository.ErrNotFound.Error())
		return
	}
	e, err := s.repository.GetEvent(r.Context(), id)
	if err != nil {
		s.repositoryError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, e)
}

func (s *server) createEvent(w http.ResponseWriter, r *http.Request) {
	f, ok := readEvent(w, r)
	if !ok {
		return
	}
	e, err := s.repository.CreateEvent(r.Context(), f)
	if err != nil {
		s.repositoryError(w, err)
		return
	}
	w.Header().Set("Location", fmt.Sprintf("/api/events/%d", e.ID))
	writeJSON(w, http.StatusCreated, e)
}

func (s *server) updateEvent(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		writeError(w, http.StatusNotFound, repository.ErrNotFound.Error())
		return
	}
	f, ok := readEvent(w, r)
	if !ok {
		return
	}
	e, err := s.repository.UpdateEvent(r.Context(), id, f)
	if err != nil {
		s.repositoryError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, e)
}

func (s *server) deleteEvent(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		writeError(w, http.StatusNotFound, repository.ErrNotFound.Error())
		return
	}
	if err := s.repository.DeleteEvent(r.Context(), id); err != nil {
		s.repositoryError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func readEvent(w http.ResponseWriter, r *http.Request) (repository.EventFields, bool) {
	mediaType, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if mediaType != "application/json" {
		writeError(w, http.StatusUnsupportedMediaType, "Content-Type must be application/json")
		return repository.EventFields{}, false
	}

	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBodyBytes))
	var f repository.EventFields
	err := dec.Decode(&f)
	if err == nil && dec.Decode(&struct{}{}) != io.EOF {
		err = errors.New("body must hold a single JSON object")
	}
	if err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			writeError(w, http.StatusRequestEntityTooLarge, "request body too large")
		} else {
			writeError(w, http.StatusBadRequest, "invalid JSON: "+err.Error())
		}
		return repository.EventFields{}, false
	}

	f.Title = strings.TrimSpace(f.Title)
	f.Location = strings.TrimSpace(f.Location)
	return f, true
}

func (s *server) repositoryError(w http.ResponseWriter, err error) {
	if errors.Is(err, repository.ErrNotFound) {
		writeError(w, http.StatusNotFound, err.Error())
		return
	}
	s.internalError(w, err)
}

func (s *server) internalError(w http.ResponseWriter, err error) {
	s.log.Error("request failed", "err", err)
	writeError(w, http.StatusInternalServerError, "internal error")
}
