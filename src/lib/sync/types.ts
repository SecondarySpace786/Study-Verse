export interface SyncRecord {
  table: string;
  id: string;
  data: Record<string, unknown> | null;
  updatedAt: number;
  deleted: boolean;
}

export interface BlobRef {
  __blob: string;
  type: string;
}

/** The cloud side of synchronisation. Implemented by Supabase, and by an in-memory fake in tests. */
export interface RemoteStore {
  /** Keeps whichever version of a record is newest. */
  push(records: SyncRecord[]): Promise<void>;
  pull(cursor: number): Promise<{ records: SyncRecord[]; cursor: number }>;
  subscribe(onChange: () => void, onConnection: (connected: boolean) => void): () => void;
  upload(path: string, blob: Blob): Promise<void>;
  download(path: string): Promise<Blob>;
}

export type SyncState = "off" | "synced" | "syncing" | "offline" | "pending" | "failed";
