package contextconn

import (
	"context"
	"fmt"
	"sort"
	"sync"
)

// Registry holds named connectors. Safe for concurrent use.
type Registry struct {
	mu         sync.RWMutex
	connectors map[string]Connector
}

// NewRegistry returns an empty registry.
func NewRegistry() *Registry {
	return &Registry{connectors: make(map[string]Connector)}
}

// Register adds or replaces a connector by name.
func (r *Registry) Register(c Connector) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.connectors[c.Name()] = c
}

// Get returns a connector by name.
func (r *Registry) Get(name string) (Connector, bool) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	c, ok := r.connectors[name]
	return c, ok
}

// Names returns sorted connector names.
func (r *Registry) Names() []string {
	r.mu.RLock()
	defer r.mu.RUnlock()
	names := make([]string, 0, len(r.connectors))
	for name := range r.connectors {
		names = append(names, name)
	}
	sort.Strings(names)
	return names
}

// Resolve runs a named connector. Errors if the connector is unknown.
func (r *Registry) Resolve(ctx context.Context, name string, query ConnectorQuery) ([]ContextItem, error) {
	c, ok := r.Get(name)
	if !ok {
		return nil, fmt.Errorf("unknown connector: %s", name)
	}
	return c.Resolve(ctx, query)
}
