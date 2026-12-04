package contextconn

import (
	"context"
	"testing"

	"github.com/Prajwal-H-Rao/MyHarness/apps/llm-server/internal/llm"
)

func TestRegistry(t *testing.T) {
	r := NewRegistry()
	r.Register(NewLocalDocumentConnector(map[string]string{"readme": "hello world"}))
	if !contains(r.Names(), "documents") {
		t.Fatalf("names = %v", r.Names())
	}
	if _, ok := r.Get("documents"); !ok {
		t.Fatal("connector not found")
	}
	if _, err := r.Resolve(context.Background(), "nope", ConnectorQuery{}); err == nil {
		t.Fatal("unknown connector accepted")
	}
}

func TestLocalDocumentResolve(t *testing.T) {
	c := NewLocalDocumentConnector(map[string]string{
		"a.md": "apples and oranges",
		"b.md": "bananas",
	})
	all, _ := c.Resolve(context.Background(), ConnectorQuery{})
	if len(all) != 2 {
		t.Fatalf("all = %d", len(all))
	}
	matched, _ := c.Resolve(context.Background(), ConnectorQuery{Query: "bananas"})
	if len(matched) != 1 || matched[0].Source != "documents:b.md" {
		t.Fatalf("matched = %v", matched)
	}
	limited, _ := c.Resolve(context.Background(), ConnectorQuery{Limit: 1})
	if len(limited) != 1 {
		t.Fatalf("limited = %d", len(limited))
	}
}

func TestBuildMessages(t *testing.T) {
	items := []ContextItem{{Source: "documents:a", Content: "ctx"}}
	msgs := BuildMessages("you are helpful", items, []llm.Message{{Role: "user", Content: "q"}})
	if len(msgs) != 2 {
		t.Fatalf("len = %d", len(msgs))
	}
	if msgs[0].Role != "system" {
		t.Fatalf("role = %q", msgs[0].Role)
	}
	if !containsStr(msgs[0].Content, "ctx") || !containsStr(msgs[0].Content, "documents:a") {
		t.Fatalf("system = %q", msgs[0].Content)
	}
	if msgs[1].Content != "q" {
		t.Fatalf("user = %q", msgs[1].Content)
	}
}

func contains(list []string, s string) bool {
	for _, v := range list {
		if v == s {
			return true
		}
	}
	return false
}

func containsStr(s, sub string) bool {
	for i := 0; i+len(sub) <= len(s); i++ {
		if s[i:i+len(sub)] == sub {
			return true
		}
	}
	return false
}
