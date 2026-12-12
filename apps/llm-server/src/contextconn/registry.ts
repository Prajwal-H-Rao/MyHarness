// Registry of named context connectors.

import type { Connector, ConnectorQuery, ContextItem } from "./connector.js";

/** Holds named connectors. */
export class ConnectorRegistry {
  private readonly connectors = new Map<string, Connector>();

  /** Add or replace a connector by name. */
  register(connector: Connector): void {
    this.connectors.set(connector.name(), connector);
  }

  /** Find a connector by name. */
  get(name: string): Connector | undefined {
    return this.connectors.get(name);
  }

  /** Sorted connector names. */
  names(): string[] {
    return [...this.connectors.keys()].sort();
  }

  /** Run a named connector. Fails for an unknown name. */
  async resolve(name: string, query: ConnectorQuery): Promise<ContextItem[]> {
    const connector = this.connectors.get(name);
    if (connector === undefined) {
      throw new Error(`unknown connector: ${name}`);
    }
    return connector.resolve(query);
  }
}
