import type { GitHubRepository } from "../types/github";

export const currentRepository: GitHubRepository = {
  owner: "prajwal",
  name: "myharness",
  localBranch: "main",
  remoteBranch: "origin/main",
  branches: [
    { name: "main", kind: "local" },
    { name: "feature/task-browser", kind: "local" },
    { name: "origin/main", kind: "remote" },
    { name: "origin/release", kind: "remote" },
  ],
};
