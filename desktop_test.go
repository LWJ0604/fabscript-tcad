package main

import (
	"bytes"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
)

func TestHostAndURL(t *testing.T) {
	for _, addr := range []string{"http://evil.invalid/test", "https://foo:secret@api.example.com/test", "file:///etc", "https://test.invalid/?key=a", "http://localhost.example.com/"} {
		if permittedURL(addr) {
			t.Fatal(addr)
		}
	}
	for _, addr := range []string{"http://127.0.0.1:11434/v1/chat/completions", "https://api.openai.com/v1/chat/completions", "http://[::1]/v1/chat/completions"} {
		if !permittedURL(addr) {
			t.Fatal(addr)
		}
	}
}
func TestBridge(t *testing.T) {
	const host = "127.0.0.1:10012"
	const origin = "http://" + host
	const token = "unique_token"
	var clock atomic.Int64
	handler := routes(host, token, &clock)
	first := httptest.NewRecorder()
	handler.ServeHTTP(first, httptest.NewRequest("GET", origin+"/"+token+"/", nil))
	if first.Code != 200 || !strings.Contains(first.Body.String(), "desktop-token") {
		t.Fatal("missing desktop page")
	}
	for _, key := range []string{"", "random", token} {
		rec := httptest.NewRecorder()
		req := httptest.NewRequest("POST", origin+"/generate", nil)
		req.Header.Set("Origin", "https://external.invalid")
		req.Header.Set("X-VP-Token", key)
		handler.ServeHTTP(rec, req)
		if rec.Code != 403 {
			t.Fatal("unexpected cross-origin response", rec.Code)
		}
	}
	calls := atomic.Int64{}
	provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		if r.Header.Get("Authorization") != "Bearer testkey" || string(body) != `{"model":"local"}` {
			t.Error("bad headers or payload")
		}
		calls.Add(1)
		io.WriteString(w, `{"choices":[]}`)
	}))
	defer provider.Close()
	for _, key := range []string{"", "random", token} {
		rec := httptest.NewRecorder()
		body := bytes.NewBufferString(`{"url":"` + provider.URL + `/chat/completions","key":"testkey","body":{"model":"local"}}`)
		req := httptest.NewRequest("POST", origin+"/generate", body)
		req.Header.Set("Origin", origin)
		req.Header.Set("X-VP-Token", key)
		handler.ServeHTTP(rec, req)
		if key != token && rec.Code != 403 {
			t.Fatal("accepted invalid token")
		}
		if key == token && (rec.Code != 200 || rec.Body.String() != `{"choices":[]}`) {
			t.Fatal("unexpected bridge response", rec.Code)
		}
	}
	if calls.Load() != 1 {
		t.Fatal("provider request count")
	}
}
