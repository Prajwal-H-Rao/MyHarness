// Context and context-connector logic.
// Connectors gather context items. A builder assembles them into model messages.

/** One piece of retrieved context. */
export interface ContextItem {
  /** Connector name or origin. */
  source: string;
  /** Text added to the model context. */
  content: string;
  /** Optional extra info. Not sent to the model by default. */
  metadata?: Record<string, string>;
}

/** Selects what a connector returns. */
export interface ConnectorQuery {
  /** User query or search string. */
  query: string;
  /** Caps returned items. Zero means the connector default. */
  limit?: number;
  /** Connector-specific fields. */
  options?: Record<string, string>;
}

/** Retrieves context items from one source. */
export interface Connector {
  /** Stable connector id. */
  name(): string;
  /** Return context items for the query. */
  resolve(query: ConnectorQuery): Promise<ContextItem[]>;
}
