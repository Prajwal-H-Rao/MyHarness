"use client";

import { useState } from "react";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import FolderRoundedIcon from "@mui/icons-material/FolderRounded";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";
import type { FileTreeProps } from "./types/file-tree";

export function FileTree({ nodes, activeFile, onSelect }: FileTreeProps) {
  const [closedPaths, setClosedPaths] = useState<Set<string>>(new Set());

  function toggleFolder(path: string) {
    setClosedPaths((current) => {
      const next = new Set(current);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  return (
    <div className="tree-list">
      {nodes.map((node) => {
        const isFolder = node.kind === "folder";
        const isOpen = !closedPaths.has(node.path);
        const isActive = node.path === activeFile;

        return (
          <div key={node.path}>
            <button
              aria-expanded={isFolder ? isOpen : undefined}
              aria-pressed={!isFolder ? isActive : undefined}
              className={`file-row${isActive ? " is-selected" : ""}`}
              onClick={() =>
                isFolder ? toggleFolder(node.path) : onSelect?.(node.path)
              }
              disabled={!isFolder && !onSelect}
              style={{ paddingLeft: 7 }}
              type="button"
            >
              {isFolder ? (
                <>
                  {isOpen ? (
                    <ExpandMoreRoundedIcon aria-hidden="true" />
                  ) : (
                    <ChevronRightRoundedIcon aria-hidden="true" />
                  )}
                  <FolderRoundedIcon aria-hidden="true" />
                </>
              ) : (
                <InsertDriveFileOutlinedIcon
                  aria-hidden="true"
                  className="file-type-icon"
                />
              )}
              <span>{node.name}</span>
            </button>
            {isFolder && isOpen && node.children && (
              <div className="tree-children">
                <FileTree
                  activeFile={activeFile}
                  nodes={node.children}
                  onSelect={onSelect}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
