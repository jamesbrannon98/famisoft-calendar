package repository

import (
	"context"
	"database/sql"
	_ "embed"
	"fmt"
	"net/url"
	"time"

	_ "modernc.org/sqlite" // pure-Go SQLite driver: no C compiler needed, cross-compiles to the Pi

	"famisoft-calendar/internal/service"
)

//go:embed schema.sql
var schema string

const schemaVersion = 1

type Repository struct {
	Db *sql.DB
}

type RepositoryInterface interface {
	ListEvents(ctx context.Context, r Range) ([]Event, error)
	GetEvent(ctx context.Context, id int64) (Event, error)
	CreateEvent(ctx context.Context, f EventFields) (Event, error)
	UpdateEvent(ctx context.Context, id int64, f EventFields) (Event, error)
	DeleteEvent(ctx context.Context, id int64) error
	SchemaVersion(ctx context.Context) (int, error)
	CloseConnection() error
}

func NewRepository(service *service.Service) (*Repository, error) {
	path := service.Config.DB

	q := url.Values{}
	q.Add("_pragma", "journal_mode(WAL)")
	q.Add("_pragma", "foreign_keys(1)")
	q.Add("_pragma", "busy_timeout(5000)")
	q.Add("_pragma", "synchronous(NORMAL)")
	db, err := sql.Open("sqlite", "file:"+path+"?"+q.Encode())
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1)

	repository := &Repository{Db: db}
	if err := repository.init(context.Background(), path); err != nil {
		db.Close()
		return nil, err
	}
	return repository, nil
}

func (repository *Repository) CloseConnection() error {
	return repository.Db.Close()
}

func (repository *Repository) SchemaVersion(ctx context.Context) (int, error) {
	var v int
	err := repository.Db.QueryRowContext(ctx, "PRAGMA user_version").Scan(&v)
	return v, err
}

func (repository *Repository) init(ctx context.Context, path string) error {
	v, err := repository.SchemaVersion(ctx)
	if err != nil {
		return fmt.Errorf("read schema version: %w", err)
	}
	switch {
	case v == schemaVersion:
		return nil
	case v != 0:
		return fmt.Errorf("database %s has schema version %d, but this server expects %d; "+
			"during development, delete the database file to recreate it", path, v, schemaVersion)
	}

	var tables int
	if err := repository.Db.QueryRowContext(ctx, "SELECT count(*) FROM sqlite_schema WHERE type = 'table'").Scan(&tables); err != nil {
		return fmt.Errorf("inspect database: %w", err)
	}
	if tables != 0 {
		return fmt.Errorf("database %s already has tables but no schema version; refusing to change it", path)
	}

	tx, err := repository.Db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if _, err := tx.ExecContext(ctx, schema); err != nil {
		return fmt.Errorf("create schema: %w", err)
	}
	if _, err := tx.ExecContext(ctx, fmt.Sprintf("PRAGMA user_version = %d", schemaVersion)); err != nil {
		return err
	}
	return tx.Commit()
}

func (repository *Repository) timestamp() string {
	return time.Now().UTC().Format(TimestampLayout)
}
