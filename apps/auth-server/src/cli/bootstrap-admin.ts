// One-time first-admin bootstrap CLI.
// Refuses when an admin already exists.
// Prompts for details. Never takes a password from shell arguments.

import { createInterface } from "node:readline/promises";
import { loadDotEnv } from "../config.js";
import { SUPERUSER_ROLE } from "../authorization.js";
import { StorageError } from "../storage/types.js";
import { createStorage } from "../storage/index.js";

/** Read all piped stdin as lines. */
async function readPipedLines(): Promise<string[]> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks)
    .toString("utf8")
    .split("\n")
    .map((line) => line.replace(/\r$/, ""));
}

/** Prompt for a password with echo muted on a TTY. */
function promptHidden(question: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    stdout.write(question);
    let value = "";
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const cleanup = (): void => {
      stdin.setRawMode?.(false);
      stdin.pause();
      stdin.off("data", onData);
    };
    const onData = (chunk: string): void => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          cleanup();
          stdout.write("\n");
          resolve(value);
          return;
        }
        if (ch === "\u0003") {
          cleanup();
          stdout.write("\n");
          reject(new Error("cancelled"));
          return;
        }
        if (ch === "\u007f" || ch === "\b") {
          value = value.slice(0, -1);
          continue;
        }
        value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

async function main(): Promise<void> {
  loadDotEnv(".env");
  const handle = await createStorage();
  const { storage } = handle;

  if (!handle.postgres) {
    console.error("DATABASE_URL is required for bootstrap. In-memory data is lost on exit.");
    await handle.pool?.end();
    process.exit(1);
  }

  if ((await storage.countAdmins()) > 0) {
    console.error("An administrator already exists. Refusing to bootstrap another.");
    await handle.pool?.end();
    process.exit(1);
  }

  const interactive = process.stdin.isTTY === true;
  let rl = interactive ? createInterface({ input: process.stdin, output: process.stdout }) : undefined;
  const piped = interactive ? [] : await readPipedLines();
  let next = 0;
  const ask = async (question: string): Promise<string> => {
    if (rl !== undefined) {
      return rl.question(question);
    }
    process.stdout.write(question);
    const value = piped[next] ?? "";
    next += 1;
    return value;
  };

  try {
    const email = (await ask("Admin email: ")).trim();
    const name = (await ask("Admin name: ")).trim();
    const question = "Admin password (min 8 chars): ";
    // Release readline so raw mode controls echo.
    rl?.close();
    rl = undefined;
    const password = interactive ? await promptHidden(question) : (process.stdout.write(question), piped[next++] ?? "");
    if (password.length < 8) {
      console.error("Password too short.");
      process.exitCode = 1;
      return;
    }

    const user = await storage.register({ email, password, name });
    await storage.changeUserAccess(user.id, { roles: [SUPERUSER_ROLE] });
    console.log(`Admin created: ${user.email}`);
  } catch (error) {
    if (error instanceof StorageError) {
      console.error(`Bootstrap failed: ${error.message}`);
    } else {
      console.error("Bootstrap failed:", (error as Error).message);
    }
    process.exitCode = 1;
  } finally {
    rl?.close();
    await handle.pool?.end();
  }
}

main().catch((error) => {
  console.error("bootstrap-admin failed", error);
  process.exit(1);
});
