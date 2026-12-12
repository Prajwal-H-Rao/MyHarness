// Process entry. Start the auth server.

import { loadDotEnv, resolveConfig } from "./config.js";
import { createAuthServer } from "./server.js";
import { UserStore } from "./users.js";

function listenPort(): number {
  const raw = process.env.PORT ?? process.env.AUTH_PORT ?? "4000";
  const port = Number(raw);
  return Number.isInteger(port) && port > 0 ? port : 4000;
}

async function main(): Promise<void> {
  // Load .env. Existing env wins.
  loadDotEnv(".env");

  const store = new UserStore(process.env.AUTH_USER_STORE_PATH);
  await store.load();

  // Resolve first. Fail fast on a bad production secret.
  resolveConfig({ store });

  const app = createAuthServer({ store });
  const port = listenPort();
  const host = process.env.AUTH_HOST ?? "0.0.0.0";

  const server = app.listen(port, host, () => {
    console.log(`auth-server listening on http://${host}:${port}`);
  });

  const shutdown = (signal: string): void => {
    console.log(`auth-server received ${signal}. Closing.`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 5000).unref();
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((error) => {
  console.error("auth-server failed to start", error);
  process.exit(1);
});
