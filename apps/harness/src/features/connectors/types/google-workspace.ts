export type GoogleWorkspaceResource = "docs" | "sheets";

export interface GoogleWorkspaceAccess {
  docs: boolean;
  sheets: boolean;
}

export interface GoogleWorkspaceConnectionProps {
  access: GoogleWorkspaceAccess;
  onAccessChange: (resource: GoogleWorkspaceResource, enabled: boolean) => void;
}
