export interface GitBranch {
  name: string;
  kind: "local" | "remote";
}

export interface GitHubRepository {
  owner: string;
  name: string;
  localBranch: string;
  remoteBranch: string;
  branches: GitBranch[];
}
