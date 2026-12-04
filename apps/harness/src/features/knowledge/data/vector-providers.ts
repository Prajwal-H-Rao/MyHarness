import type { VectorProvider } from "../types/knowledge";

export const vectorProviders: VectorProvider[] = [
  "Qdrant",
  "Pinecone",
  "Weaviate",
  "pgvector",
];
