// Package contextconn handles context and context-connector logic.
//
// Context connectors gather context items from sources, then a builder
// assembles them into model messages. Context handling lives here.
//
// features.md sources to implement later: reference documents, Google Workspace
// Docs/Sheets (drive.file scope), MCP, vector stores (Qdrant, Pinecone,
// Weaviate, pgvector), memory. Those backends are not connected. This package
// defines the connector contract and a built-in local-document connector.
package contextconn

import "context"

// ContextItem is one piece of retrieved context.
type ContextItem struct {
	// Source is the connector name or origin.
	Source string `json:"source"`
	// Content is the text added to the model context.
	Content string `json:"content"`
	// Metadata is optional extra info. Not sent to the model by default.
	Metadata map[string]string `json:"metadata,omitempty"`
}

// ConnectorQuery selects what a connector should return.
type ConnectorQuery struct {
	// Query is the user query or search string.
	Query string `json:"query"`
	// Limit caps returned items. Zero means connector default.
	Limit int `json:"limit,omitempty"`
	// Options passes connector-specific fields.
	Options map[string]string `json:"options,omitempty"`
}

// Connector retrieves context items from one source.
type Connector interface {
	// Name is a stable connector id.
	Name() string
	// Resolve returns context items for the query.
	Resolve(ctx context.Context, query ConnectorQuery) ([]ContextItem, error)
}
