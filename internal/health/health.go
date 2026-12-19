package health

import (
	"encoding/json"
	"log/slog"
	"net/http"

	"famisoft-calendar/internal/repository"
)

type response struct {
	Status        string `json:"status"`
	SchemaVersion int    `json:"schemaVersion"`
}

func Handler(repository repository.RepositoryInterface, log *slog.Logger) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		v, err := repository.SchemaVersion(r.Context())
		if err != nil {
			log.Error("health check: database unreachable", "err", err)
			w.WriteHeader(http.StatusServiceUnavailable)
			_ = json.NewEncoder(w).Encode(map[string]string{"error": "database unreachable"})
			return
		}
		_ = json.NewEncoder(w).Encode(response{Status: "ok", SchemaVersion: v})
	}
}
