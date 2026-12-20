package handlers

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"log/slog"
	"mime"
	"net/http"
	"strings"

	"famisoft-calendar/internal/auth"
	"famisoft-calendar/internal/health"
	"famisoft-calendar/internal/repository"
)

type server struct {
	repository repository.RepositoryInterface
	log        *slog.Logger
	limiter    *auth.Limiter
	dummyHash  string
}

func New(repository repository.RepositoryInterface, ui fs.FS, log *slog.Logger) (http.Handler, error) {
	dummyHash, err := auth.DummyHash()
	if err != nil {
		return nil, fmt.Errorf("prepare sign-in: %w", err)
	}
	s := &server{repository: repository, log: log, limiter: auth.NewLimiter(), dummyHash: dummyHash}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", health.Handler(repository, log))
	mux.HandleFunc("POST /api/login", s.login)
	mux.HandleFunc("POST /api/logout", s.logout)
	mux.HandleFunc("POST /api/signup", s.signup)
	mux.HandleFunc("GET /api/family-code", s.requireAdmin(s.getFamilyCode))
	mux.HandleFunc("POST /api/family-code", s.requireAdmin(s.newFamilyCode))
	mux.HandleFunc("DELETE /api/family-code", s.requireAdmin(s.deleteFamilyCode))
	mux.HandleFunc("GET /api/me", s.requireUser(s.me))
	mux.HandleFunc("GET /api/events", s.requireUser(s.listEvents))
	mux.HandleFunc("POST /api/events", s.requireUser(s.createEvent))
	mux.HandleFunc("GET /api/events/{id}", s.requireUser(s.getEvent))
	mux.HandleFunc("PUT /api/events/{id}", s.requireUser(s.updateEvent))
	mux.HandleFunc("DELETE /api/events/{id}", s.requireUser(s.deleteEvent))
	mux.HandleFunc("GET /api/tasks", s.requireUser(s.listTasks))
	mux.HandleFunc("POST /api/tasks", s.requireUser(s.createTask))
	mux.HandleFunc("DELETE /api/tasks/done", s.requireUser(s.clearDoneTasks))
	mux.HandleFunc("PUT /api/tasks/{id}", s.requireUser(s.updateTask))
	mux.HandleFunc("POST /api/tasks/{id}/move", s.requireUser(s.moveTask))
	mux.HandleFunc("DELETE /api/tasks/{id}", s.requireUser(s.deleteTask))
	mux.Handle("/", fallback(newStaticHandler(ui, log)))

	crossOrigin := http.NewCrossOriginProtection()
	return securityHeaders(crossOrigin.Handler(mux)), nil
}

const contentSecurityPolicy = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
	"img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; " +
	"form-action 'self'; frame-ancestors 'none'"

func securityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Content-Security-Policy", contentSecurityPolicy)
		h.Set("Strict-Transport-Security", "max-age=31536000")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("X-Frame-Options", "DENY")
		h.Set("Cross-Origin-Opener-Policy", "same-origin")
		if strings.HasPrefix(r.URL.Path, "/api/") {
			h.Set("Cache-Control", "no-store")
		}
		next.ServeHTTP(w, r)
	})
}

func (s *server) repositoryError(w http.ResponseWriter, err error) {
	if errors.Is(err, repository.ErrNotFound) || errors.Is(err, repository.ErrTaskNotFound) {
		writeError(w, http.StatusNotFound, err.Error())
		return
	}
	s.internalError(w, err)
}

func (s *server) internalError(w http.ResponseWriter, err error) {
	s.log.Error("request failed", "err", err)
	writeError(w, http.StatusInternalServerError, "internal error")
}

func fallback(static http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/api" || strings.HasPrefix(r.URL.Path, "/api/") {
			if r.Method != http.MethodGet && r.Method != http.MethodHead {
				writeError(w, http.StatusMethodNotAllowed, "method not allowed")
				return
			}
			writeError(w, http.StatusNotFound, "not found")
			return
		}
		static.ServeHTTP(w, r)
	})
}

func decodeJSON(w http.ResponseWriter, r *http.Request, v any, limit int64) bool {
	mediaType, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if mediaType != "application/json" {
		writeError(w, http.StatusUnsupportedMediaType, "Content-Type must be application/json")
		return false
	}
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, limit))
	err := dec.Decode(v)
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
		return false
	}
	return true
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}
