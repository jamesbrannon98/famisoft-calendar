package auth

import (
	"sync"
	"time"
)

type Limiter struct {
	mu      sync.Mutex
	entries map[string]*limitEntry
	now     func() time.Time
}

type limitEntry struct {
	failures    int
	nextAllowed time.Time
	lastFailure time.Time
}

const (
	freeFailures = 3
	baseWait     = time.Second
	maxWait      = 15 * time.Minute
	forgetAfter  = 24 * time.Hour
	maxEntries   = 10_000
)

func NewLimiter() *Limiter {
	return &Limiter{entries: map[string]*limitEntry{}, now: time.Now}
}

func (l *Limiter) Wait(keys ...string) time.Duration {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := l.now()
	var longest time.Duration
	for _, k := range keys {
		if e, ok := l.entries[k]; ok {
			if wait := e.nextAllowed.Sub(now); wait > longest {
				longest = wait
			}
		}
	}
	return longest
}

func (l *Limiter) Fail(keys ...string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := l.now()
	for _, k := range keys {
		e, ok := l.entries[k]
		if !ok || now.Sub(e.lastFailure) > forgetAfter {
			if !ok && len(l.entries) >= maxEntries {
				l.prune(now)
			}
			e = &limitEntry{}
			l.entries[k] = e
		}
		e.failures++
		e.lastFailure = now
		if over := e.failures - freeFailures; over > 0 {
			wait := maxWait
			if over <= 20 {
				wait = min(baseWait<<(over-1), maxWait)
			}
			e.nextAllowed = now.Add(wait)
		}
	}
}

func (l *Limiter) Succeed(keys ...string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	for _, k := range keys {
		delete(l.entries, k)
	}
}

func (l *Limiter) prune(now time.Time) {
	for k, e := range l.entries {
		if now.Sub(e.lastFailure) > forgetAfter {
			delete(l.entries, k)
		}
	}
	for len(l.entries) >= maxEntries {
		var oldestKey string
		var oldest time.Time
		for k, e := range l.entries {
			if oldestKey == "" || e.lastFailure.Before(oldest) {
				oldestKey, oldest = k, e.lastFailure
			}
		}
		delete(l.entries, oldestKey)
	}
}
