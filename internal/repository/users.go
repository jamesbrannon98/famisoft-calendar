package repository

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
	"time"
)

var (
	ErrUserNotFound  = errors.New("user not found")
	ErrUsernameTaken = errors.New("that username is already taken")
	ErrNoFamilyCode  = errors.New("no family code")
)

type User struct {
	ID       int64  `json:"id"`
	Username string `json:"username"`
	IsAdmin  bool   `json:"isAdmin"`
}

const SessionLength = 90 * 24 * time.Hour

func (repository *Repository) CreateUser(ctx context.Context, username, passwordHash string, isAdmin bool) (User, error) {
	now := repository.timestamp()
	u := User{Username: username, IsAdmin: isAdmin}
	err := repository.Db.QueryRowContext(ctx, `
		INSERT INTO users (username, password_hash, is_admin, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?)
		RETURNING id`,
		username, passwordHash, isAdmin, now, now).Scan(&u.ID)
	if err != nil {
		if strings.Contains(err.Error(), "UNIQUE constraint failed: users.username") {
			return User{}, ErrUsernameTaken
		}
		return User{}, fmt.Errorf("create user: %w", err)
	}
	return u, nil
}

func (repository *Repository) GetUserByUsername(ctx context.Context, username string) (User, string, error) {
	var u User
	var hash string
	err := repository.Db.QueryRowContext(ctx,
		`SELECT id, username, is_admin, password_hash FROM users WHERE username = ?`, username).
		Scan(&u.ID, &u.Username, &u.IsAdmin, &hash)
	if errors.Is(err, sql.ErrNoRows) {
		return User{}, "", ErrUserNotFound
	}
	if err != nil {
		return User{}, "", fmt.Errorf("get user: %w", err)
	}
	return u, hash, nil
}

func (repository *Repository) CountUsers(ctx context.Context) (int, error) {
	var n int
	if err := repository.Db.QueryRowContext(ctx, `SELECT count(*) FROM users`).Scan(&n); err != nil {
		return 0, fmt.Errorf("count users: %w", err)
	}
	return n, nil
}

func (repository *Repository) ListUsers(ctx context.Context) ([]User, error) {
	rows, err := repository.Db.QueryContext(ctx, `SELECT id, username, is_admin FROM users ORDER BY username`)
	if err != nil {
		return nil, fmt.Errorf("list users: %w", err)
	}
	defer rows.Close()
	users := []User{}
	for rows.Next() {
		var u User
		if err := rows.Scan(&u.ID, &u.Username, &u.IsAdmin); err != nil {
			return nil, fmt.Errorf("list users: %w", err)
		}
		users = append(users, u)
	}
	return users, rows.Err()
}

func (repository *Repository) SetPasswordHash(ctx context.Context, userID int64, hash string, signOut bool) error {
	tx, err := repository.Db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	res, err := tx.ExecContext(ctx, `UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`,
		hash, repository.timestamp(), userID)
	if err != nil {
		return fmt.Errorf("set password: %w", err)
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrUserNotFound
	}
	if signOut {
		if _, err := tx.ExecContext(ctx, `DELETE FROM sessions WHERE user_id = ?`, userID); err != nil {
			return fmt.Errorf("end sessions: %w", err)
		}
	}
	return tx.Commit()
}

func (repository *Repository) DeleteUser(ctx context.Context, userID int64) error {
	res, err := repository.Db.ExecContext(ctx, `DELETE FROM users WHERE id = ?`, userID)
	if err != nil {
		return fmt.Errorf("delete user: %w", err)
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrUserNotFound
	}
	return nil
}

func (repository *Repository) CreateSession(ctx context.Context, tokenHash string, userID int64) (time.Time, error) {
	now := time.Now().UTC()
	expires := now.Add(SessionLength)
	if _, err := repository.Db.ExecContext(ctx, `DELETE FROM sessions WHERE expires_at <= ?`,
		now.Format(TimestampLayout)); err != nil {
		return time.Time{}, fmt.Errorf("clear expired sessions: %w", err)
	}
	_, err := repository.Db.ExecContext(ctx, `
		INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)`,
		tokenHash, userID, now.Format(TimestampLayout), expires.Format(TimestampLayout))
	if err != nil {
		return time.Time{}, fmt.Errorf("create session: %w", err)
	}
	return expires, nil
}

func (repository *Repository) GetSession(ctx context.Context, tokenHash string) (User, time.Time, error) {
	var u User
	var expires string
	err := repository.Db.QueryRowContext(ctx, `
		SELECT u.id, u.username, u.is_admin, s.expires_at
		FROM sessions s JOIN users u ON u.id = s.user_id
		WHERE s.token_hash = ? AND s.expires_at > ?`,
		tokenHash, repository.timestamp()).Scan(&u.ID, &u.Username, &u.IsAdmin, &expires)
	if errors.Is(err, sql.ErrNoRows) {
		return User{}, time.Time{}, ErrUserNotFound
	}
	if err != nil {
		return User{}, time.Time{}, fmt.Errorf("get session: %w", err)
	}
	t, err := time.Parse(TimestampLayout, expires)
	if err != nil {
		return User{}, time.Time{}, fmt.Errorf("get session: %w", err)
	}
	return u, t, nil
}

func (repository *Repository) RenewSession(ctx context.Context, tokenHash string) (time.Time, error) {
	expires := time.Now().UTC().Add(SessionLength)
	_, err := repository.Db.ExecContext(ctx, `UPDATE sessions SET expires_at = ? WHERE token_hash = ?`,
		expires.Format(TimestampLayout), tokenHash)
	if err != nil {
		return time.Time{}, fmt.Errorf("renew session: %w", err)
	}
	return expires, nil
}

func (repository *Repository) DeleteSession(ctx context.Context, tokenHash string) error {
	if _, err := repository.Db.ExecContext(ctx, `DELETE FROM sessions WHERE token_hash = ?`, tokenHash); err != nil {
		return fmt.Errorf("delete session: %w", err)
	}
	return nil
}

func (repository *Repository) GetFamilyCode(ctx context.Context) (string, string, error) {
	var hash, created string
	err := repository.Db.QueryRowContext(ctx, `SELECT code_hash, created_at FROM family_code WHERE id = 1`).
		Scan(&hash, &created)
	if errors.Is(err, sql.ErrNoRows) {
		return "", "", ErrNoFamilyCode
	}
	if err != nil {
		return "", "", fmt.Errorf("get family code: %w", err)
	}
	return hash, created, nil
}

func (repository *Repository) SetFamilyCode(ctx context.Context, hash string) (string, error) {
	now := repository.timestamp()
	_, err := repository.Db.ExecContext(ctx, `
		INSERT INTO family_code (id, code_hash, created_at) VALUES (1, ?, ?)
		ON CONFLICT (id) DO UPDATE SET code_hash = excluded.code_hash, created_at = excluded.created_at`,
		hash, now)
	if err != nil {
		return "", fmt.Errorf("set family code: %w", err)
	}
	return now, nil
}

func (repository *Repository) DeleteFamilyCode(ctx context.Context) error {
	if _, err := repository.Db.ExecContext(ctx, `DELETE FROM family_code`); err != nil {
		return fmt.Errorf("delete family code: %w", err)
	}
	return nil
}
