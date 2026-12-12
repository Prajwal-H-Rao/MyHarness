// Process entry. Start the auth server.

import { loadDotEnv, resolveConfig } from "./config.js";
import { createAuthServer } from "./server.js";
import { createStorage } from "./storage/index.js";

function listenPort(): number {
  const raw = process.env.PORT ?? process.env.AUTH_PORT ?? "4000";
  const port = Number(raw);
  return Number.isInteger(port) && port > 0 ? port : 4000;
}

async function main(): Promise<void> {
  // Load .env. Existing env wins.
  loadDotEnv(".env");

  // PostgreSQL when DATABASE_URL is set. In-memory otherwise.
  const handle = await createStorage();
  // Resolve first. Fail fast on a bad production secret.
  resolveConfig({ storage: handle.storage });

  const app = createAuthServer({ storage: handle.storage });
  const port = listenPort();
  const host = process.env.AUTH_HOST ?? "0.0.0.0";

  const server = app.listen(port, host, () => {
    console.log(
      `auth-server listening on http://${host}:${port} (storage: ${handle.postgres ? "postgres" : "memory"})`,
    );
  });

  const shutdown = (signal: string): void => {
    console.log(`auth-server received ${signal}. Closing.`);
    server.close(() => {
      void handle.pool?.end().finally(() => process.exit(0));
      if (handle.pool === undefined) {
        process.exit(0);
      }
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((error) => {
  console.error("auth-server failed to start", error);
  process.exit(1);
});
