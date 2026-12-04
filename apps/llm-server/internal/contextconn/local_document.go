package contextconn

import (
	"context"
	"strings"
)

// LocalDocumentConnector returns caller-supplied reference documents as context.
// features.md: select multiple reference documents; no upload or processing here.
// Use it for context handling without an external backend.
type LocalDocumentConnector struct {
	// ConnectorName is the connector id. Default "documents".
	ConnectorName string
	// Documents are name->content pairs.
	Documents map[string]string
}

// NewLocalDocumentConnector returns a document connector.
func NewLocalDocumentConnector(documents map[string]string) *LocalDocumentConnector {
	return &LocalDocumentConnector{ConnectorName: "documents", Documents: documents}
}

// Name returns the connector id.
func (c *LocalDocumentConnector) Name() string {
	if c.ConnectorName != "" {
		return c.ConnectorName
	}
	return "documents"
}

// Resolve returns documents. If Query is non-empty, keep matching documents.
func (c *LocalDocumentConnector) Resolve(_ context.Context, query ConnectorQuery) ([]ContextItem, error) {
	needle := strings.ToLower(strings.TrimSpace(query.Query))
	var items []ContextItem
	for name, content := range c.Documents {
		if needle != "" && !strings.Contains(strings.ToLower(name+" "+content), needle) {
			continue
		}
		items = append(items, ContextItem{Source: c.Name() + ":" + name, Content: content})
		if query.Limit > 0 && len(items) >= query.Limit {
			break
		}
	}
	return items, nil
}
