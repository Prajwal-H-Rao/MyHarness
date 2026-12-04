"use client";

import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import GitHubIcon from "@mui/icons-material/GitHub";
import { useState } from "react";
import { Select } from "@prajwalrao/me-wi";
import { FileTree } from "@/features/explorer/FileTree";
import { projectTree } from "@/features/explorer/data/tree";
import { currentRepository } from "./data/repository";

export function GitHubTreePanel() {
  const [selectedBranch, setSelectedBranch] = useState(
    currentRepository.localBranch,
  );
  const branchOptions = currentRepository.branches.map((branch) => ({
    label: `${branch.kind === "local" ? "Local" : "Remote"} · ${branch.name}`,
    value: branch.name,
  }));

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
        <div className="github-branches">
          <div>
            <span>Local branch</span>
            <strong>{currentRepository.localBranch}</strong>
          </div>
          <div>
            <span>Remote branch</span>
            <strong>{currentRepository.remoteBranch}</strong>
          </div>
          <label className="control-label" htmlFor="github-branch">
            View branch
          </label>
          <Select
            aria-label="Select branch"
            className="github-branch-select"
            id="github-branch"
            onChange={(event) => setSelectedBranch(event.target.value)}
            options={branchOptions}
            size="s"
            value={selectedBranch}
          />
        </div>
        <div className="github-note">
          Sample tree for <strong>{selectedBranch}</strong>
        </div>
        <FileTree nodes={projectTree} />
      </div>
    </>
  );
}
