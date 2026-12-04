"use client";

import FolderOpenOutlinedIcon from "@mui/icons-material/FolderOpenOutlined";
import type { ExplorerPanelProps } from "./types/file-tree";
import { FileTree } from "./FileTree";

export function ExplorerPanel({
  nodes,
  activeFile,
  onSelectFile,
}: ExplorerPanelProps) {
  return (
    <>
      <div className="panel-heading">
        <span>Explorer</span>
      </div>
      <div className="panel-content">
        <div className="workspace-title">
          <FolderOpenOutlinedIcon aria-hidden="true" />
          <span>MYHARNESS</span>
        </div>
        <FileTree
          activeFile={activeFile}
          nodes={nodes}
          onSelect={onSelectFile}
        />
      </div>
    </>
  );
}
