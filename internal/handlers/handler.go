package handlers

import (
	"encoding/json"
	"io/fs"
	"log/slog"
	"net/http"
	"strings"

	"famisoft-calendar/internal/health"
	"famisoft-calendar/internal/repository"
)

type server struct {
	repository repository.RepositoryInterface
	log        *slog.Logger
}

func New(repository repository.RepositoryInterface, ui fs.FS, log *slog.Logger) http.Handler {
	s := &server{repository: repository, log: log}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", health.Handler(repository, log))
	mux.HandleFunc("GET /api/events", s.listEvents)
	mux.HandleFunc("POST /api/events", s.createEvent)
	mux.HandleFunc("GET /api/events/{id}", s.getEvent)
	mux.HandleFunc("PUT /api/events/{id}", s.updateEvent)
	mux.HandleFunc("DELETE /api/events/{id}", s.deleteEvent)
	mux.Handle("/", fallback(newStaticHandler(ui, log)))
	return mux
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

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}
