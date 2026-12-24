package main

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestUsernameValidation(t *testing.T) {
	valid := []string{"leetcode_user", "coder-123", "A", strings.Repeat("x", 50)}
	for _, username := range valid {
		if !validUsername.MatchString(username) {
			t.Errorf("expected %q to be valid", username)
		}
	}
	invalid := []string{"", "not a valid username", "a/b", strings.Repeat("x", 51)}
	for _, username := range invalid {
		if validUsername.MatchString(username) {
			t.Errorf("expected %q to be invalid", username)
		}
	}
}

func TestHealthEndpoint(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	rec := httptest.NewRecorder()
	newHandler().ServeHTTP(rec, req)
	if rec.Code != http.StatusOK || strings.TrimSpace(rec.Body.String()) != "ok" {
		t.Fatalf("unexpected health response: status=%d body=%q", rec.Code, rec.Body.String())
	}
}

func TestStaticAssets(t *testing.T) {
	for _, path := range []string{"/", "/style.css", "/app.js"} {
		req := httptest.NewRequest(http.MethodGet, path, nil)
		rec := httptest.NewRecorder()
		newHandler().ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Errorf("%s returned status %d", path, rec.Code)
		}
		if rec.Body.Len() == 0 {
			t.Errorf("%s returned an empty body", path)
		}
	}
}

func TestProfileRejectsInvalidUsername(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "/api/profile?username=not%20valid", nil)
	rec := httptest.NewRecorder()
	newHandler().ServeHTTP(rec, req)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for invalid username, got %d", rec.Code)
	}
}

func TestProfileRejectsNonGetMethod(t *testing.T) {
	req := httptest.NewRequest(http.MethodPost, "/api/profile?username=valid_user", nil)
	rec := httptest.NewRecorder()
	newHandler().ServeHTTP(rec, req)
	if rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("expected 405 for POST, got %d", rec.Code)
	}
}
