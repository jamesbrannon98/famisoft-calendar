package handlers

import (
	"net/http"
	"regexp"
	"strconv"
	"strings"

	"famisoft-calendar/internal/repository"
)

var plainDate = regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`)

type tasksResponse struct {
	Tasks []repository.Task `json:"tasks"`
}

func (s *server) listTasks(w http.ResponseWriter, r *http.Request) {
	tasks, err := s.repository.ListTasks(r.Context())
	if err != nil {
		s.internalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, tasksResponse{Tasks: tasks})
}

func (s *server) createTask(w http.ResponseWriter, r *http.Request) {
	var body struct {
		repository.TaskFields
		Status string `json:"status"`
	}
	if !decodeJSON(w, r, &body, maxBodyBytes) || !checkTask(w, &body.TaskFields) {
		return
	}
	if body.Status == "" {
		body.Status = "toDo"
	}
	if !repository.ValidStatus(body.Status) {
		writeError(w, http.StatusBadRequest, "status must be toDo, inProgress or done")
		return
	}
	t, err := s.repository.CreateTask(r.Context(), body.TaskFields, body.Status, currentUser(r).ID)
	if err != nil {
		s.internalError(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, t)
}

func (s *server) updateTask(w http.ResponseWriter, r *http.Request) {
	id, ok := taskID(w, r)
	if !ok {
		return
	}
	var f repository.TaskFields
	if !decodeJSON(w, r, &f, maxBodyBytes) || !checkTask(w, &f) {
		return
	}
	t, err := s.repository.UpdateTask(r.Context(), id, f, currentUser(r).ID)
	if err != nil {
		s.repositoryError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, t)
}

func (s *server) moveTask(w http.ResponseWriter, r *http.Request) {
	id, ok := taskID(w, r)
	if !ok {
		return
	}
	var body struct {
		Status string  `json:"status"`
		Order  []int64 `json:"order"`
	}
	if !decodeJSON(w, r, &body, maxBodyBytes) {
		return
	}
	if !repository.ValidStatus(body.Status) {
		writeError(w, http.StatusBadRequest, "status must be toDo, inProgress or done")
		return
	}
	t, err := s.repository.MoveTask(r.Context(), id, body.Status, body.Order, currentUser(r).ID)
	if err != nil {
		s.repositoryError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, t)
}

func (s *server) deleteTask(w http.ResponseWriter, r *http.Request) {
	id, ok := taskID(w, r)
	if !ok {
		return
	}
	if err := s.repository.DeleteTask(r.Context(), id); err != nil {
		s.repositoryError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *server) clearDoneTasks(w http.ResponseWriter, r *http.Request) {
	if _, err := s.repository.DeleteDoneTasks(r.Context()); err != nil {
		s.internalError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func taskID(w http.ResponseWriter, r *http.Request) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil || id <= 0 {
		writeError(w, http.StatusNotFound, repository.ErrTaskNotFound.Error())
		return 0, false
	}
	return id, true
}

func checkTask(w http.ResponseWriter, f *repository.TaskFields) bool {
	f.Title = strings.TrimSpace(f.Title)
	f.Notes = strings.TrimSpace(f.Notes)
	if f.Title == "" {
		writeError(w, http.StatusBadRequest, "a task needs a title")
		return false
	}
	if f.DueDate != "" && !plainDate.MatchString(f.DueDate) {
		writeError(w, http.StatusBadRequest, "dueDate must be YYYY-MM-DD")
		return false
	}
	return true
}
