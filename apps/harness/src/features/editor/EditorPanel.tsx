"use client";

import Editor from "@monaco-editor/react";
import { useEffect, useState } from "react";
import CodeRoundedIcon from "@mui/icons-material/CodeRounded";
import { Button, Tooltip } from "@prajwalrao/me-wi";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import MoreHorizRoundedIcon from "@mui/icons-material/MoreHorizRounded";
import type { EditorPanelProps } from "./types/editor";

export function EditorPanel({ activeFile, file, theme }: EditorPanelProps) {
  const [contents, setContents] = useState(file.contents);

  useEffect(() => setContents(file.contents), [activeFile, file.contents]);

  return (
    <section aria-label="Code editor" className="editor-workspace">
      <div className="editor-toolbar">
        <div aria-label="File path" className="breadcrumbs">
          <span>myharness</span>
          {activeFile.split("/").filter(Boolean).map((part) => (
            <span className="breadcrumbs-part" key={`${activeFile}-${part}`}>
              <span aria-hidden="true">/</span>
              {part}
            </span>
          ))}
        </div>
        <div className="toolbar-group">
          <Tooltip content="Copy file path">
            <Button
              aria-label="Copy file path"
              className="top-action"
              onClick={() => void navigator.clipboard?.writeText(activeFile)}
              size="s"
              variant="ghost"
            >
              <ContentCopyRoundedIcon />
            </Button>
          </Tooltip>
          <Button
            aria-label="More editor actions"
            className="top-action"
            size="s"
            variant="ghost"
          >
            <MoreHorizRoundedIcon />
          </Button>
        </div>
      </div>
      <div aria-label={`${activeFile.split("/").at(-1)} editor tab`} className="editor-tabs">
        <div className="editor-tab">
          <CodeRoundedIcon aria-hidden="true" />
          <span>{activeFile.split("/").at(-1)}</span>
        </div>
      </div>
      <div className="editor-surface">
        <Editor
          height="100%"
          language={file.language}
          loading={<div className="editor-loading">Loading editor…</div>}
          onChange={(value) => setContents(value ?? "")}
          options={{
            automaticLayout: true,
            fontFamily: '"IBM Plex Mono", monospace',
            fontSize: 13,
            minimap: { enabled: false },
            padding: { top: 16 },
            readOnly: false,
            scrollBeyondLastLine: false,
            tabSize: 2,
          }}
          theme={theme === "dark" ? "vs-dark" : "vs"}
          value={contents}
        />
      </div>
    </section>
  );
}
