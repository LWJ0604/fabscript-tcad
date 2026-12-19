// FabScript uses an installed Edge/Chrome app window, with a browser fallback.
// The loopback API bridge avoids provider CORS requirements on desktop.
package main

import (
	"bytes"
	"crypto/rand"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sync/atomic"
	"time"
)

//go:embed dist/index.html
var page []byte

type completion struct {
	URL    string
	Key    string
	Claude bool
	Body   json.RawMessage
}

func permittedURL(raw string) bool {
	u, err := url.Parse(raw)
	if err != nil || u.Hostname() == "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" {
		return false
	}
	if u.Scheme == "https" {
		return true
	}
	return u.Scheme == "http" && (u.Hostname() == "localhost" || u.Hostname() == "127.0.0.1" || u.Hostname() == "::1")
}

func bridge(w http.ResponseWriter, r *http.Request) {
	var c completion
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 2<<20)).Decode(&c) != nil || !permittedURL(c.URL) || len(c.Body) == 0 {
		http.Error(w, "Invalid request", 400)
		return
	}
	req, err := http.NewRequestWithContext(r.Context(), http.MethodPost, c.URL, bytes.NewReader(c.Body))
	if err != nil {
		http.Error(w, "Invalid endpoint", 400)
		return
	}
	req.Header.Set("Content-Type", "application/json")
	if c.Claude {
		req.Header.Set("x-api-key", c.Key)
		req.Header.Set("anthropic-version", "2023-06-01")
	} else if c.Key != "" {
		req.Header.Set("Authorization", "Bearer "+c.Key)
	}
	client := http.Client{Timeout: 88 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return errors.New("redirect blocked") }}
	res, err := client.Do(req)
	if err != nil {
		http.Error(w, "Provider unavailable", 502)
		return
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		w.WriteHeader(res.StatusCode)
		return
	}
	data, err := io.ReadAll(io.LimitReader(res.Body, 4<<20))
	if err != nil || !json.Valid(data) {
		http.Error(w, "Invalid JSON response", 502)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Write(data)
}

func routes(host, token string, alive *atomic.Int64) http.Handler {
	origin := "http://" + host
	html := bytes.Replace(page, []byte("<head>"), []byte(`<head><meta name="desktop-token" content="`+token+`">`), 1)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Content-Security-Policy", "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'")
		if r.Host != host {
			http.Error(w, "Forbidden", 403)
			return
		}
		if r.Method == "GET" && r.URL.Path == "/"+token+"/" {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Write(html)
			return
		}
		if r.Method != "POST" || r.Header.Get("X-VP-Token") != token || r.Header.Get("Origin") != origin {
			http.Error(w, "Forbidden", 403)
			return
		}
		alive.Store(time.Now().Unix())
		switch r.URL.Path {
		case "/alive":
			w.WriteHeader(204)
		case "/generate":
			bridge(w, r)
		default:
			http.NotFound(w, r)
		}
	})
}

func openWindow(addr string) error {
	var apps, fallback []string
	switch runtime.GOOS {
	case "windows":
		for _, base := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles"), os.Getenv("LOCALAPPDATA")} {
			if base == "" {
				continue
			}
			apps = append(apps, filepath.Join(base, "Microsoft", "Edge", "Application", "msedge.exe"), filepath.Join(base, "Google", "Chrome", "Application", "chrome.exe"))
		}
		fallback = []string{"rundll32.exe", "url.dll,FileProtocolHandler", addr}
	case "darwin":
		apps = []string{"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"}
		fallback = []string{"open", addr}
	default:
		apps = []string{"google-chrome", "microsoft-edge", "chromium", "chromium-browser"}
		fallback = []string{"xdg-open", addr}
	}
	for _, app := range apps {
		if err := exec.Command(app, "--app="+addr, "--window-size=1440,940").Start(); err == nil {
			return nil
		}
	}
	return exec.Command(fallback[0], fallback[1:]...).Start()
}

func main() {
	ln, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		log.Fatal(err)
	}
	entropy := make([]byte, 24)
	if _, err = rand.Read(entropy); err != nil {
		log.Fatal(err)
	}
	token := hex.EncodeToString(entropy)
	host := ln.Addr().String()
	var alive atomic.Int64
	alive.Store(time.Now().Unix())
	srv := http.Server{Handler: routes(host, token, &alive), ReadHeaderTimeout: 8 * time.Second, ReadTimeout: 15 * time.Second, IdleTimeout: 30 * time.Second}
	addr := "http://" + host + "/" + token + "/"
	if len(os.Args) > 1 && os.Args[1] == "--no-open" {
		fmt.Println(addr)
	} else if err = openWindow(addr); err != nil {
		fmt.Println("Open", addr)
	}
	go func() {
		for range time.Tick(20 * time.Second) {
			if time.Now().Unix()-alive.Load() > 300 {
				srv.Close()
				return
			}
		}
	}()
	if err = srv.Serve(ln); !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
}
