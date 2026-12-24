package main

import (
	"bytes"
	"context"
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

const endpoint = "https://leetcode.com/graphql"

var validUsername = regexp.MustCompile(`^[A-Za-z0-9_-]{1,50}$`)

//go:embed web/*
var webFiles embed.FS

type Profile struct {
	Username          string               `json:"username"`
	RealName          string               `json:"realName,omitempty"`
	Avatar            string               `json:"avatar,omitempty"`
	Ranking           *int                 `json:"ranking,omitempty"`
	TotalSolved       int                  `json:"totalSolved"`
	EasySolved        int                  `json:"easySolved"`
	MediumSolved      int                  `json:"mediumSolved"`
	HardSolved        int                  `json:"hardSolved"`
	TotalSubmissions  int                  `json:"totalSubmissions"`
	AcceptanceRate    float64              `json:"acceptanceRate"`
	ContestRating     *float64             `json:"contestRating,omitempty"`
	ContestsAttended  *int                 `json:"contestsAttended,omitempty"`
	ContestGlobalRank *int                 `json:"contestGlobalRank,omitempty"`
	FetchedAt         string               `json:"fetchedAt"`
	RecentAccepted    []acceptedSubmission `json:"recentAccepted"`
}

type graphRequest struct {
	Query     string         `json:"query"`
	Variables map[string]any `json:"variables"`
}

const profileQuery = `query userProfile($username: String!) {
 matchedUser(username: $username) {
  username
  profile { realName userAvatar ranking }
  submitStats {
   acSubmissionNum { difficulty count }
   totalSubmissionNum { difficulty count }
  }
 }
 userContestRanking(username: $username) { attendedContestsCount rating globalRanking }
}`

type countRow struct {
	Difficulty string `json:"difficulty"`
	Count      int    `json:"count"`
}

type acceptedSubmission struct {
	Title         string `json:"title"`
	TitleSlug     string `json:"titleSlug"`
	Timestamp     string `json:"timestamp"`
	StatusDisplay string `json:"statusDisplay"`
}

type graphResponse struct {
	Errors []struct {
		Message string `json:"message"`
	} `json:"errors"`
	Data struct {
		Matched *struct {
			Username string `json:"username"`
			Profile  struct {
				RealName string `json:"realName"`
				Avatar   string `json:"userAvatar"`
				Ranking  *int   `json:"ranking"`
			} `json:"profile"`
			Recent []acceptedSubmission `json:"recentAcSubmissionList"`
			Stats  struct {
				Accepted []countRow `json:"acSubmissionNum"`
				Total    []countRow `json:"totalSubmissionNum"`
			} `json:"submitStats"`
		} `json:"matchedUser"`
		Contest *struct {
			Attended int     `json:"attendedContestsCount"`
			Rating   float64 `json:"rating"`
			Rank     int     `json:"globalRanking"`
		} `json:"userContestRanking"`
	} `json:"data"`
}

type cachedProfile struct {
	profile Profile
	expires time.Time
}
type app struct {
	client *http.Client
	mu     sync.Mutex
	cache  map[string]cachedProfile
}

func fetchProfile(ctx context.Context, client *http.Client, username string) (Profile, error) {
	username = strings.TrimSpace(username)
	if !validUsername.MatchString(username) {
		return Profile{}, errors.New("invalid username: use 1–50 letters, numbers, underscores or hyphens")
	}
	body, _ := json.Marshal(graphRequest{Query: profileQuery, Variables: map[string]any{"username": username}})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(body))
	if err != nil {
		return Profile{}, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")
	req.Header.Set("Origin", "https://leetcode.com")
	req.Header.Set("Referer", "https://leetcode.com/")
	req.Header.Set("User-Agent", "Mozilla/5.0 LeetCode-Arena/2.0")
	resp, err := client.Do(req)
	if err != nil {
		return Profile{}, fmt.Errorf("could not reach LeetCode: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return Profile{}, fmt.Errorf("LeetCode returned HTTP %d", resp.StatusCode)
	}
	raw, err := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
	if err != nil {
		return Profile{}, err
	}
	var data graphResponse
	if err := json.Unmarshal(raw, &data); err != nil {
		return Profile{}, errors.New("LeetCode returned an unreadable response")
	}
	if len(data.Errors) > 0 {
		return Profile{}, fmt.Errorf("LeetCode: %s", data.Errors[0].Message)
	}
	if data.Data.Matched == nil {
		return Profile{}, fmt.Errorf("profile %q was not found or is not public", username)
	}
	m := data.Data.Matched
	p := Profile{Username: m.Username, RealName: m.Profile.RealName, Avatar: m.Profile.Avatar, Ranking: m.Profile.Ranking, FetchedAt: time.Now().UTC().Format(time.RFC3339), RecentAccepted: m.Recent}
	for _, s := range m.Stats.Accepted {
		switch strings.ToLower(s.Difficulty) {
		case "all":
			p.TotalSolved = s.Count
		case "easy":
			p.EasySolved = s.Count
		case "medium":
			p.MediumSolved = s.Count
		case "hard":
			p.HardSolved = s.Count
		}
	}
	for _, s := range m.Stats.Total {
		if strings.EqualFold(s.Difficulty, "all") {
			p.TotalSubmissions = s.Count
		}
	}
	if p.TotalSolved == 0 {
		p.TotalSolved = p.EasySolved + p.MediumSolved + p.HardSolved
	}
	if p.TotalSubmissions > 0 {
		p.AcceptanceRate = float64(p.TotalSolved) / float64(p.TotalSubmissions) * 100
	}
	if data.Data.Contest != nil && data.Data.Contest.Rating > 0 {
		rating, attended, rank := data.Data.Contest.Rating, data.Data.Contest.Attended, data.Data.Contest.Rank
		p.ContestRating, p.ContestsAttended, p.ContestGlobalRank = &rating, &attended, &rank
	}
	return p, nil
}

func (a *app) profile(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	username := strings.TrimSpace(r.URL.Query().Get("username"))
	if !validUsername.MatchString(username) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Enter a valid LeetCode username."})
		return
	}
	key := strings.ToLower(username)
	a.mu.Lock()
	if hit, ok := a.cache[key]; ok && time.Now().Before(hit.expires) {
		a.mu.Unlock()
		writeJSON(w, http.StatusOK, hit.profile)
		return
	}
	a.mu.Unlock()
	ctx, cancel := context.WithTimeout(r.Context(), 18*time.Second)
	defer cancel()
	p, err := fetchProfile(ctx, a.client, username)
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": err.Error()})
		return
	}
	a.mu.Lock()
	a.cache[key] = cachedProfile{profile: p, expires: time.Now().Add(5 * time.Minute)}
	a.mu.Unlock()
	writeJSON(w, http.StatusOK, p)
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func newHandler() http.Handler {
	static, err := fs.Sub(webFiles, "web")
	if err != nil {
		panic(err)
	}
	a := &app{client: &http.Client{Timeout: 18 * time.Second}, cache: make(map[string]cachedProfile)}
	mux := http.NewServeMux()
	mux.HandleFunc("/api/profile", a.profile)
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("ok"))
	})
	mux.Handle("/", http.FileServer(http.FS(static)))
	return mux
}

func main() {
	handler := newHandler()
	port := strings.TrimSpace(os.Getenv("PORT"))
	if port == "" {
		port = "8080"
	}
	if _, err := strconv.Atoi(port); err != nil {
		log.Fatalf("invalid PORT %q", port)
	}
	addr := net.JoinHostPort("0.0.0.0", port)
	log.Printf("LeetCode Arena listening on %s", addr)
	log.Fatal(http.ListenAndServe(addr, handler))
}
