// Command server starts the auth HTTP server.
package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/Prajwal-H-Rao/MyHarness/apps/auth-server/internal/httpapi"
	"github.com/Prajwal-H-Rao/MyHarness/apps/auth-server/internal/users"
)

func main() {
	// Load .env into process env. Existing env wins. Optional.
	loadDotEnv(".env")
	addr := listenAddr()
	secret := os.Getenv("AUTH_JWT_SECRET")
	nodeEnv := os.Getenv("NODE_ENV")
	if secret == "" {
		if nodeEnv == "production" {
			log.Fatal("AUTH_JWT_SECRET must be set in production")
		}
		secret = "dev-only-insecure-secret-change-me"
		log.Println("auth-server: using development JWT secret. Set AUTH_JWT_SECRET in production.")
	}

	ttl := time.Hour
	if raw := os.Getenv("AUTH_TOKEN_TTL_SECONDS"); raw != "" {
		if secs, err := strconv.Atoi(raw); err == nil && secs > 0 {
			ttl = time.Duration(secs) * time.Second
		}
	}

	store := users.NewStore(os.Getenv("AUTH_USER_STORE_PATH"))
	if err := store.Load(); err != nil {
		log.Fatalf("auth-server: load user store: %v", err)
	}

	// Refresh token TTL. Default 24h.
	refreshTTL := 24 * time.Hour
	if raw := os.Getenv("AUTH_REFRESH_TOKEN_TTL_SECONDS"); raw != "" {
		if secs, err := strconv.Atoi(raw); err == nil && secs > 0 {
			refreshTTL = time.Duration(secs) * time.Second
		}
	}

	handler := httpapi.NewServer(httpapi.Config{
		Store:       store,
		JWTSecret:   secret,
		TokenTTL:    ttl,
		Issuer:      os.Getenv("AUTH_JWT_ISSUER"),
		Audience:    os.Getenv("AUTH_JWT_AUDIENCE"),
		RefreshTTL:  refreshTTL,
		OAuthSecret: os.Getenv("AUTH_OAUTH_SECRET"),
		CORSOrigin:  os.Getenv("AUTH_CORS_ORIGIN"),
	})

	srv := &http.Server{
		Addr:              addr,
		Handler:           handler,
		ReadHeaderTimeout: 5 * time.Second,
	}

	// Shut down on SIGINT/SIGTERM.
	go func() {
		sigCh := make(chan os.Signal, 1)
		signal.Notify(sigCh, syscall.SIGINT, syscall.SIGTERM)
		<-sigCh
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = srv.Shutdown(ctx)
	}()

	log.Printf("auth-server listening on http://%s", addr)
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatalf("auth-server: %v", err)
	}
}

func listenAddr() string {
	host := os.Getenv("AUTH_HOST")
	if host == "" {
		host = "0.0.0.0"
	}
	port := os.Getenv("PORT")
	if port == "" {
		port = os.Getenv("AUTH_PORT")
	}
	if port == "" {
		port = "4000"
	}
	return host + ":" + port
}

// loadDotEnv reads KEY=VALUE lines into env. Does not override set vars.
func loadDotEnv(path string) {
	data, err := os.ReadFile(path)
	if err != nil {
		return
	}
	for _, line := range strings.Split(string(data), "\n") {
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		k, v, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		k = strings.TrimSpace(k)
		v = strings.Trim(strings.TrimSpace(v), "\"'")
		if k != "" {
			if _, exists := os.LookupEnv(k); !exists {
				_ = os.Setenv(k, v)
			}
		}
	}
}
