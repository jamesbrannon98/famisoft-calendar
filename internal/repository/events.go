package repository

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
)

const (
	InstantLayout   = "2006-01-02T15:04:05Z"
	TimestampLayout = "2006-01-02T15:04:05.000Z"
)

var ErrNotFound = errors.New("event not found")

type EventFields struct {
	Title    string `json:"title"`
	AllDay   bool   `json:"allDay"`
	StartAt  string `json:"startAt"`
	EndAt    string `json:"endAt"`
	TimeZone string `json:"timeZone"`
	Location string `json:"location"`
	Notes    string `json:"notes"`
}

type Event struct {
	ID int64 `json:"id"`
	EventFields
	CreatedBy string `json:"createdBy,omitempty"` // usernames; empty once the user is removed
	UpdatedBy string `json:"updatedBy,omitempty"`
	CreatedAt string `json:"createdAt"`
	UpdatedAt string `json:"updatedAt"`
}

type Range struct {
	StartAt, EndAt string
}

const selectEvents = `SELECT e.id, e.title, e.all_day, e.start_at, e.end_at,
	e.time_zone, e.location, e.notes, coalesce(c.username, ''), coalesce(u.username, ''),
	e.created_at, e.updated_at
	FROM events e
	LEFT JOIN users c ON c.id = e.created_by
	LEFT JOIN users u ON u.id = e.updated_by`

func (repository *Repository) ListEvents(ctx context.Context, r Range) ([]Event, error) {
	rows, err := repository.Db.QueryContext(ctx, `
		`+selectEvents+`
		WHERE e.start_at < ? AND e.end_at > ?
		ORDER BY e.start_at, e.id`,
		r.EndAt, r.StartAt)
	if err != nil {
		return nil, fmt.Errorf("list events: %w", err)
	}
	defer rows.Close()

	events := []Event{}
	for rows.Next() {
		e, err := scanEvent(rows)
		if err != nil {
			return nil, fmt.Errorf("list events: %w", err)
		}
		events = append(events, e)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("list events: %w", err)
	}
	return events, nil
}

func (repository *Repository) GetEvent(ctx context.Context, id int64) (Event, error) {
	e, err := scanEvent(repository.Db.QueryRowContext(ctx, selectEvents+` WHERE e.id = ?`, id))
	if errors.Is(err, sql.ErrNoRows) {
		return Event{}, ErrNotFound
	}
	if err != nil {
		return Event{}, fmt.Errorf("get event %d: %w", id, err)
	}
	return e, nil
}

func (repository *Repository) CreateEvent(ctx context.Context, f EventFields, userID int64) (Event, error) {
	now := repository.timestamp()
	var id int64
	err := repository.Db.QueryRowContext(ctx, `
		INSERT INTO events (title, all_day, start_at, end_at,
			time_zone, location, notes, created_by, updated_by, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
		RETURNING id`,
		f.Title, f.AllDay, f.StartAt, f.EndAt,
		f.TimeZone, f.Location, f.Notes, userID, userID, now, now).Scan(&id)
	if err != nil {
		return Event{}, fmt.Errorf("create event: %w", err)
	}
	return repository.GetEvent(ctx, id)
}

func (repository *Repository) UpdateEvent(ctx context.Context, id int64, f EventFields, userID int64) (Event, error) {
	res, err := repository.Db.ExecContext(ctx, `
		UPDATE events SET title = ?, all_day = ?, start_at = ?, end_at = ?,
			time_zone = ?, location = ?, notes = ?, updated_by = ?, updated_at = ?
		WHERE id = ?`,
		f.Title, f.AllDay, f.StartAt, f.EndAt,
		f.TimeZone, f.Location, f.Notes, userID, repository.timestamp(), id)
	if err != nil {
		return Event{}, fmt.Errorf("update event %d: %w", id, err)
	}
	if n, err := res.RowsAffected(); err != nil {
		return Event{}, fmt.Errorf("update event %d: %w", id, err)
	} else if n == 0 {
		return Event{}, ErrNotFound
	}
	return repository.GetEvent(ctx, id)
}

func (repository *Repository) DeleteEvent(ctx context.Context, id int64) error {
	res, err := repository.Db.ExecContext(ctx, `DELETE FROM events WHERE id = ?`, id)
	if err != nil {
		return fmt.Errorf("delete event %d: %w", id, err)
	}
	n, err := res.RowsAffected()
	if err != nil {
		return fmt.Errorf("delete event %d: %w", id, err)
	}
	if n == 0 {
		return ErrNotFound
	}
	return nil
}

type scanner interface {
	Scan(dest ...any) error
}

func scanEvent(s scanner) (Event, error) {
	var e Event
	err := s.Scan(&e.ID, &e.Title, &e.AllDay, &e.StartAt, &e.EndAt,
		&e.TimeZone, &e.Location, &e.Notes, &e.CreatedBy, &e.UpdatedBy, &e.CreatedAt, &e.UpdatedAt)
	return e, err
}
