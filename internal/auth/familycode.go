package auth

import (
	"crypto/rand"
	"strings"
)

const codeAlphabet = "34679ACDEFGHJKMNPQRTUVWXY"

const familyCodeLength = 12

func NewFamilyCode() (string, error) {
	var out strings.Builder
	for i := range familyCodeLength {
		if i > 0 && i%4 == 0 {
			out.WriteByte('-')
		}
		n, err := randIndex(len(codeAlphabet))
		if err != nil {
			return "", err
		}
		out.WriteByte(codeAlphabet[n])
	}
	return out.String(), nil
}

func NormalizeFamilyCode(code string) string {
	var out strings.Builder
	for _, r := range strings.ToUpper(code) {
		if r != '-' && r != ' ' {
			out.WriteRune(r)
		}
	}
	return out.String()
}

func randIndex(n int) (int, error) {
	limit := 256 - 256%n
	var b [1]byte
	for {
		if _, err := rand.Read(b[:]); err != nil {
			return 0, err
		}
		if int(b[0]) < limit {
			return int(b[0]) % n, nil
		}
	}
}
