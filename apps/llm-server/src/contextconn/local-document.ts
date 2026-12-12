// Built-in reference-document connector.
// features.md: select multiple reference documents. No upload or processing here.

import type { Connector, ConnectorQuery, ContextItem } from "./connector.js";

/** Returns caller-supplied documents as context. Deterministic order. */
export class LocalDocumentConnector implements Connector {
  private readonly connectorName: string;
  private readonly documents: Map<string, string>;

  constructor(documents: Record<string, string> = {}, connectorName = "documents") {
    this.connectorName = connectorName;
    this.documents = new Map(Object.entries(documents));
  }

  /** Connector id. */
  name(): string {
    return this.connectorName;
  }

  /** Return documents. Filter by query when non-empty. Cap by limit. */
  async resolve(query: ConnectorQuery): Promise<ContextItem[]> {
    const needle = (query.query ?? "").trim().toLowerCase();
    // Sort names for stable order and a stable limit subset.
    const names = [...this.documents.keys()].sort();
    const items: ContextItem[] = [];
    for (const name of names) {
      const content = this.documents.get(name) ?? "";
      if (needle !== "" && !`${name} ${content}`.toLowerCase().includes(needle)) {
        continue;
      }
      items.push({ source: `${this.name()}:${name}`, content });
      if (query.limit !== undefined && query.limit > 0 && items.length >= query.limit) {
        break;
      }
    }
    return items;
  }
}
