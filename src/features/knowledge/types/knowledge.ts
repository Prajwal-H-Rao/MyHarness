export type VectorProvider = "Qdrant" | "Pinecone" | "Weaviate" | "pgvector";

export interface ContextDocument {
  name: string;
  size: number;
}

export interface KnowledgePanelProps {
  recordingEnabled: boolean;
  onRecordingChange: (enabled: boolean) => void;
}
