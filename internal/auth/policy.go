package auth

import (
	"errors"
	"fmt"
	"strings"
	"unicode/utf8"
)

const (
	MinPasswordLength = 12
	MaxPasswordLength = 256
)

func NormalizeUsername(username string) string {
	return strings.TrimSpace(username)
}

func CheckUsername(username string) error {
	if username == "" || len(username) > 32 {
		return errors.New("a username must be 1 to 32 characters")
	}
	for _, r := range username {
		if !(r >= 'a' && r <= 'z' || r >= 'A' && r <= 'Z' || r >= '0' && r <= '9' || r == '.' || r == '-' || r == '_') {
			return errors.New("a username may use only letters, digits, '.', '-' and '_'")
		}
	}
	return nil
}

func CheckPassword(password, username string) error {
	n := utf8.RuneCountInString(password)
	if n < MinPasswordLength {
		return fmt.Errorf("the password must be at least %d characters", MinPasswordLength)
	}
	if len(password) > MaxPasswordLength {
		return fmt.Errorf("the password must be at most %d characters", MaxPasswordLength)
	}
	if username != "" && strings.Contains(strings.ToLower(password), strings.ToLower(username)) {
		return errors.New("the password must not contain the username")
	}
	first, _ := utf8.DecodeRuneInString(password)
	if strings.Count(password, string(first)) == n {
		return errors.New("the password must not be one character repeated")
	}
	return nil
}
