package handlers

import (
	"context"
	"errors"
	"fmt"
	"math"
	"net"
	"net/http"
	"strings"
	"time"

	"famisoft-calendar/internal/auth"
	"famisoft-calendar/internal/repository"
)

const sessionCookie = "__Host-session"

const renewAfter = 24 * time.Hour

const maxLoginBodyBytes = 4 << 10

type userKey struct{}

func currentUser(r *http.Request) repository.User {
	u, _ := r.Context().Value(userKey{}).(repository.User)
	return u
}

type loginRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

type userResponse struct {
	User repository.User `json:"user"`
}

const wrongLogin = "Wrong username or password."

func (s *server) login(w http.ResponseWriter, r *http.Request) {
	var req loginRequest
	if !decodeJSON(w, r, &req, maxLoginBodyBytes) {
		return
	}
	username := auth.NormalizeUsername(req.Username)
	addr := clientAddr(r)
	keys := []string{"user:" + strings.ToLower(username), "addr:" + addr}

	if wait := s.limiter.Wait(keys...); wait > 0 {
		seconds := int(math.Ceil(wait.Seconds()))
		w.Header().Set("Retry-After", fmt.Sprint(seconds))
		writeError(w, http.StatusTooManyRequests,
			fmt.Sprintf("Too many failed attempts. Try again in %s.", waitText(seconds)))
		return
	}

	user, hash, err := s.repository.GetUserByUsername(r.Context(), username)
	known := err == nil
	if errors.Is(err, repository.ErrUserNotFound) {
		hash = s.dummyHash
	} else if err != nil {
		s.internalError(w, err)
		return
	}
	ok := false
	outdated := false
	if len(req.Password) <= auth.MaxPasswordLength {
		ok, outdated, err = auth.VerifyPassword(r.Context(), req.Password, hash)
		if err != nil {
			s.internalError(w, err)
			return
		}
	}
	if !ok || !known {
		s.limiter.Fail(keys...)
		s.log.Warn("Sign-in failed", "username", truncate(username, 40), "addr", addr)
		writeError(w, http.StatusUnauthorized, wrongLogin)
		return
	}
	s.limiter.Succeed(keys...)

	if outdated {
		if newHash, err := auth.HashPassword(r.Context(), req.Password); err == nil {
			if err := s.repository.SetPasswordHash(r.Context(), user.ID, newHash, false); err != nil {
				s.log.Warn("Couldn't upgrade password hash", "user", user.Username, "err", err)
			}
		}
	}

	if s.startSession(w, r, user) {
		s.log.Info("Signed in", "user", user.Username, "addr", addr)
		writeJSON(w, http.StatusOK, userResponse{User: user})
	}
}

func (s *server) startSession(w http.ResponseWriter, r *http.Request, user repository.User) bool {
	token, tokenHash, err := auth.NewSessionToken()
	if err != nil {
		s.internalError(w, err)
		return false
	}
	expires, err := s.repository.CreateSession(r.Context(), tokenHash, user.ID)
	if err != nil {
		s.internalError(w, err)
		return false
	}
	setSessionCookie(w, token, expires)
	return true
}

type signupRequest struct {
	FamilyCode string `json:"familyCode"`
	Username   string `json:"username"`
	Password   string `json:"password"`
}

const wrongFamilyCode = "That family code isn't right. Ask the calendar's admin for the current one."

func (s *server) signup(w http.ResponseWriter, r *http.Request) {
	var req signupRequest
	if !decodeJSON(w, r, &req, maxLoginBodyBytes) {
		return
	}
	username := auth.NormalizeUsername(req.Username)
	if err := auth.CheckUsername(username); err != nil {
		writeError(w, http.StatusBadRequest, capitalize(err.Error())+".")
		return
	}
	if err := auth.CheckPassword(req.Password, username); err != nil {
		writeError(w, http.StatusBadRequest, capitalize(err.Error())+".")
		return
	}

	addr := clientAddr(r)
	keys := []string{"code:" + addr, "addr:" + addr}
	if wait := s.limiter.Wait(keys...); wait > 0 {
		seconds := int(math.Ceil(wait.Seconds()))
		w.Header().Set("Retry-After", fmt.Sprint(seconds))
		writeError(w, http.StatusTooManyRequests,
			fmt.Sprintf("Too many failed attempts. Try again in %s.", waitText(seconds)))
		return
	}

	codeHash, _, err := s.repository.GetFamilyCode(r.Context())
	if errors.Is(err, repository.ErrNoFamilyCode) {
		writeError(w, http.StatusForbidden, "Creating accounts is turned off. Ask the calendar's admin for a family code.")
		return
	}
	if err != nil {
		s.internalError(w, err)
		return
	}
	code := auth.NormalizeFamilyCode(req.FamilyCode)
	ok := false
	if len(code) <= 64 {
		if ok, _, err = auth.VerifyPassword(r.Context(), code, codeHash); err != nil {
			s.internalError(w, err)
			return
		}
	}
	if !ok {
		s.limiter.Fail(keys...)
		s.log.Warn("Account creation refused: wrong family code", "addr", addr)
		writeError(w, http.StatusUnauthorized, wrongFamilyCode)
		return
	}
	s.limiter.Succeed(keys...)

	hash, err := auth.HashPassword(r.Context(), req.Password)
	if err != nil {
		s.internalError(w, err)
		return
	}
	user, err := s.repository.CreateUser(r.Context(), username, hash, false)
	if errors.Is(err, repository.ErrUsernameTaken) {
		writeError(w, http.StatusConflict, "That username is taken. Choose another.")
		return
	}
	if err != nil {
		s.internalError(w, err)
		return
	}
	if s.startSession(w, r, user) {
		s.log.Info("Account created", "user", user.Username, "addr", addr)
		writeJSON(w, http.StatusCreated, userResponse{User: user})
	}
}

type familyCodeResponse struct {
	Active    bool   `json:"active"`
	CreatedAt string `json:"createdAt,omitempty"`
	Code      string `json:"code,omitempty"`
}

func (s *server) requireAdmin(next http.HandlerFunc) http.HandlerFunc {
	return s.requireUser(func(w http.ResponseWriter, r *http.Request) {
		if !currentUser(r).IsAdmin {
			writeError(w, http.StatusForbidden, "only the calendar's admin can do that")
			return
		}
		next(w, r)
	})
}

func (s *server) getFamilyCode(w http.ResponseWriter, r *http.Request) {
	_, created, err := s.repository.GetFamilyCode(r.Context())
	if errors.Is(err, repository.ErrNoFamilyCode) {
		writeJSON(w, http.StatusOK, familyCodeResponse{})
		return
	}
	if err != nil {
		s.internalError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, familyCodeResponse{Active: true, CreatedAt: created})
}

func (s *server) newFamilyCode(w http.ResponseWriter, r *http.Request) {
	code, err := auth.NewFamilyCode()
	if err != nil {
		s.internalError(w, err)
		return
	}
	hash, err := auth.HashPassword(r.Context(), auth.NormalizeFamilyCode(code))
	if err != nil {
		s.internalError(w, err)
		return
	}
	created, err := s.repository.SetFamilyCode(r.Context(), hash)
	if err != nil {
		s.internalError(w, err)
		return
	}
	s.log.Info("New family code made", "user", currentUser(r).Username)
	writeJSON(w, http.StatusOK, familyCodeResponse{Active: true, CreatedAt: created, Code: code})
}

func (s *server) deleteFamilyCode(w http.ResponseWriter, r *http.Request) {
	if err := s.repository.DeleteFamilyCode(r.Context()); err != nil {
		s.internalError(w, err)
		return
	}
	s.log.Info("Account creation turned off", "user", currentUser(r).Username)
	w.WriteHeader(http.StatusNoContent)
}

func (s *server) logout(w http.ResponseWriter, r *http.Request) {
	if c, err := r.Cookie(sessionCookie); err == nil {
		if err := s.repository.DeleteSession(r.Context(), auth.HashSessionToken(c.Value)); err != nil {
			s.internalError(w, err)
			return
		}
	}
	clearSessionCookie(w)
	w.WriteHeader(http.StatusNoContent)
}

func (s *server) me(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, userResponse{User: currentUser(r)})
}

func (s *server) requireUser(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		c, err := r.Cookie(sessionCookie)
		if err != nil || c.Value == "" {
			writeError(w, http.StatusUnauthorized, "sign in required")
			return
		}
		tokenHash := auth.HashSessionToken(c.Value)
		user, expires, err := s.repository.GetSession(r.Context(), tokenHash)
		if errors.Is(err, repository.ErrUserNotFound) {
			clearSessionCookie(w)
			writeError(w, http.StatusUnauthorized, "sign in required")
			return
		}
		if err != nil {
			s.internalError(w, err)
			return
		}
		if time.Until(expires) < repository.SessionLength-renewAfter {
			if expires, err = s.repository.RenewSession(r.Context(), tokenHash); err != nil {
				s.internalError(w, err)
				return
			}
			setSessionCookie(w, c.Value, expires)
		}
		next(w, r.WithContext(context.WithValue(r.Context(), userKey{}, user)))
	}
}

func setSessionCookie(w http.ResponseWriter, token string, expires time.Time) {
	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookie,
		Value:    token,
		Path:     "/",
		Expires:  expires,
		MaxAge:   int(time.Until(expires).Seconds()),
		Secure:   true,
		HttpOnly: true,
		SameSite: http.SameSiteStrictMode,
	})
}

func clearSessionCookie(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookie,
		Path:     "/",
		MaxAge:   -1,
		Secure:   true,
		HttpOnly: true,
		SameSite: http.SameSiteStrictMode,
	})
}

func clientAddr(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}
	if ip := net.ParseIP(host); ip != nil && ip.IsLoopback() {
		if fwd := r.Header.Get("X-Forwarded-For"); fwd != "" {
			parts := strings.Split(fwd, ",")
			if last := strings.TrimSpace(parts[len(parts)-1]); last != "" {
				return last
			}
		}
	}
	return host
}

func waitText(seconds int) string {
	if seconds < 60 {
		if seconds == 1 {
			return "1 second"
		}
		return fmt.Sprintf("%d seconds", seconds)
	}
	minutes := (seconds + 59) / 60
	if minutes == 1 {
		return "1 minute"
	}
	return fmt.Sprintf("%d minutes", minutes)
}

func capitalize(s string) string {
	if s == "" {
		return s
	}
	return strings.ToUpper(s[:1]) + s[1:]
}

func truncate(s string, n int) string {
	if len(s) <= n {
		return s
	}
	return s[:n] + "…"
}
