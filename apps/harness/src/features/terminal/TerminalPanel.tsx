"use client";

import { useEffect, useRef } from "react";
import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";

export function TerminalPanel() {
  const terminalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!terminalRef.current) return;

    const fitAddon = new FitAddon();
    const terminal = new Terminal({
      allowProposedApi: false,
      cursorBlink: false,
      fontFamily: '"IBM Plex Mono", monospace',
      fontSize: 12,
      theme: {
        background: getComputedStyle(document.documentElement)
          .getPropertyValue("--terminal-bg")
          .trim(),
        foreground: getComputedStyle(document.documentElement)
          .getPropertyValue("--text")
          .trim(),
        cursor: getComputedStyle(document.documentElement)
          .getPropertyValue("--accent")
          .trim(),
      },
    });

    terminal.loadAddon(fitAddon);
    terminal.open(terminalRef.current);
    fitAddon.fit();
    terminal.write(
      "\x1b[38;5;108m$ \x1b[0mReady for a backend connection.\\r\\n",
    );
    terminal.write("Choose a session to attach when the runtime is available.\\r\\n");

    return () => terminal.dispose();
  }, []);

  return (
    <div
      aria-label="Terminal output"
      className="terminal-view"
      ref={terminalRef}
    />
  );
}
