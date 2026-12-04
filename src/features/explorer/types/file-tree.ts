export interface FileTreeNode {
  name: string;
  path: string;
  kind: "file" | "folder";
  children?: FileTreeNode[];
}

export interface FileTreeProps {
  nodes: FileTreeNode[];
  activeFile?: string;
  onSelect?: (path: string) => void;
}

export interface ExplorerPanelProps {
  nodes: FileTreeNode[];
  activeFile: string;
  onSelectFile: (path: string) => void;
}
