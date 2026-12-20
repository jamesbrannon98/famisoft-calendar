package repository

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
)

var ErrTaskNotFound = errors.New("task not found")

type TaskFields struct {
	Title   string `json:"title"`
	Notes   string `json:"notes"`
	DueDate string `json:"dueDate"`
}

type Task struct {
	ID int64 `json:"id"`
	TaskFields
	Status      string `json:"status"`
	SortOrder   int64  `json:"sortOrder"`
	CompletedAt string `json:"completedAt,omitempty"`
	CreatedBy   string `json:"createdBy,omitempty"`
	UpdatedBy   string `json:"updatedBy,omitempty"`
	CreatedAt   string `json:"createdAt"`
	UpdatedAt   string `json:"updatedAt"`
}

func ValidStatus(status string) bool {
	return status == "toDo" || status == "inProgress" || status == "done"
}

const selectTasks = `SELECT t.id, t.title, t.notes, t.due_date, t.status, t.sort_order,
	t.completed_at, coalesce(c.username, ''), coalesce(u.username, ''), t.created_at, t.updated_at
	FROM tasks t
	LEFT JOIN users c ON c.id = t.created_by
	LEFT JOIN users u ON u.id = t.updated_by`

func (repository *Repository) ListTasks(ctx context.Context) ([]Task, error) {
	rows, err := repository.Db.QueryContext(ctx, selectTasks+` ORDER BY t.status, t.sort_order, t.id`)
	if err != nil {
		return nil, fmt.Errorf("list tasks: %w", err)
	}
	defer rows.Close()
	tasks := []Task{}
	for rows.Next() {
		t, err := scanTask(rows)
		if err != nil {
			return nil, fmt.Errorf("list tasks: %w", err)
		}
		tasks = append(tasks, t)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("list tasks: %w", err)
	}
	return tasks, nil
}

func (repository *Repository) GetTask(ctx context.Context, id int64) (Task, error) {
	t, err := scanTask(repository.Db.QueryRowContext(ctx, selectTasks+` WHERE t.id = ?`, id))
	if errors.Is(err, sql.ErrNoRows) {
		return Task{}, ErrTaskNotFound
	}
	if err != nil {
		return Task{}, fmt.Errorf("get task %d: %w", id, err)
	}
	return t, nil
}

func (repository *Repository) CreateTask(ctx context.Context, f TaskFields, status string, userID int64) (Task, error) {
	now := repository.timestamp()
	completedAt := ""
	if status == "done" {
		completedAt = now
	}
	var id int64
	err := repository.Db.QueryRowContext(ctx, `
		INSERT INTO tasks (title, notes, due_date, status, sort_order, completed_at,
			created_by, updated_by, created_at, updated_at)
		VALUES (?, ?, ?, ?, (SELECT coalesce(max(sort_order) + 1, 0) FROM tasks WHERE status = ?),
			?, ?, ?, ?, ?)
		RETURNING id`,
		f.Title, f.Notes, f.DueDate, status, status, completedAt, userID, userID, now, now).Scan(&id)
	if err != nil {
		return Task{}, fmt.Errorf("create task: %w", err)
	}
	return repository.GetTask(ctx, id)
}

func (repository *Repository) UpdateTask(ctx context.Context, id int64, f TaskFields, userID int64) (Task, error) {
	res, err := repository.Db.ExecContext(ctx, `
		UPDATE tasks SET title = ?, notes = ?, due_date = ?, updated_by = ?, updated_at = ?
		WHERE id = ?`,
		f.Title, f.Notes, f.DueDate, userID, repository.timestamp(), id)
	if err != nil {
		return Task{}, fmt.Errorf("update task %d: %w", id, err)
	}
	if n, err := res.RowsAffected(); err != nil {
		return Task{}, fmt.Errorf("update task %d: %w", id, err)
	} else if n == 0 {
		return Task{}, ErrTaskNotFound
	}
	return repository.GetTask(ctx, id)
}

func (repository *Repository) MoveTask(ctx context.Context, id int64, status string, order []int64, userID int64) (Task, error) {
	tx, err := repository.Db.BeginTx(ctx, nil)
	if err != nil {
		return Task{}, fmt.Errorf("move task %d: %w", id, err)
	}
	defer tx.Rollback()

	now := repository.timestamp()
	res, err := tx.ExecContext(ctx, `
		UPDATE tasks SET
			completed_at = CASE WHEN ? = 'done' THEN (CASE WHEN completed_at = '' THEN ? ELSE completed_at END) ELSE '' END,
			status = ?,
			sort_order = (SELECT coalesce(max(sort_order) + 1, 0) FROM tasks WHERE status = ? AND id <> ?),
			updated_by = CASE WHEN status <> ? THEN ? ELSE updated_by END,
			updated_at = CASE WHEN status <> ? THEN ? ELSE updated_at END
		WHERE id = ?`,
		status, now, status, status, id, status, userID, status, now, id)
	if err != nil {
		return Task{}, fmt.Errorf("move task %d: %w", id, err)
	}
	if n, err := res.RowsAffected(); err != nil {
		return Task{}, fmt.Errorf("move task %d: %w", id, err)
	} else if n == 0 {
		return Task{}, ErrTaskNotFound
	}
	for position, otherID := range order {
		if _, err := tx.ExecContext(ctx, `UPDATE tasks SET sort_order = ? WHERE id = ? AND status = ?`,
			position, otherID, status); err != nil {
			return Task{}, fmt.Errorf("move task %d: %w", id, err)
		}
	}
	if err := tx.Commit(); err != nil {
		return Task{}, fmt.Errorf("move task %d: %w", id, err)
	}
	return repository.GetTask(ctx, id)
}

func (repository *Repository) DeleteTask(ctx context.Context, id int64) error {
	res, err := repository.Db.ExecContext(ctx, `DELETE FROM tasks WHERE id = ?`, id)
	if err != nil {
		return fmt.Errorf("delete task %d: %w", id, err)
	}
	n, err := res.RowsAffected()
	if err != nil {
		return fmt.Errorf("delete task %d: %w", id, err)
	}
	if n == 0 {
		return ErrTaskNotFound
	}
	return nil
}

func (repository *Repository) DeleteDoneTasks(ctx context.Context) (int64, error) {
	res, err := repository.Db.ExecContext(ctx, `DELETE FROM tasks WHERE status = 'done'`)
	if err != nil {
		return 0, fmt.Errorf("clear completed tasks: %w", err)
	}
	return res.RowsAffected()
}

func scanTask(s scanner) (Task, error) {
	var t Task
	err := s.Scan(&t.ID, &t.Title, &t.Notes, &t.DueDate, &t.Status, &t.SortOrder,
		&t.CompletedAt, &t.CreatedBy, &t.UpdatedBy, &t.CreatedAt, &t.UpdatedAt)
	return t, err
}
