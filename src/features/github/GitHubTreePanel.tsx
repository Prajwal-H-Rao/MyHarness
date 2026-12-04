"use client";

import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import GitHubIcon from "@mui/icons-material/GitHub";
import { FileTree } from "@/features/explorer/FileTree";
import { projectTree } from "@/features/explorer/data/tree";
import { currentRepository } from "./data/repository";

export function GitHubTreePanel() {
  return (
    <>
      <div className="panel-heading">
        <span>GitHub</span>
        <GitHubIcon aria-hidden="true" fontSize="small" />
      </div>
      <div className="panel-content">
        <div className="workspace-title">
          <AccountTreeOutlinedIcon aria-hidden="true" />
          <span>{currentRepository.owner}/{currentRepository.name}</span>
        </div>
        <div className="github-note">
          Sample tree on <strong>{currentRepository.branch}</strong>
        </div>
        <FileTree nodes={projectTree} />
      </div>
    </>
  );
}
