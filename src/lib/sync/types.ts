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
  size?: number;
}

export interface RecordPage {
  records: SyncRecord[];
  /** Position of the last record returned. */
  cursor: number;
  more: boolean;
}

export type Progress = (fraction: number) => void;

/** The cloud side of synchronisation. Implemented by Supabase, and by an in-memory fake in tests. */
export interface RemoteStore {
  /** Keeps whichever version of a record is newest. */
  push(records: SyncRecord[]): Promise<void>;
  /** Records written after `cursor`, oldest first, one page at a time. */
  pull(cursor: number): Promise<RecordPage>;
  /** `table:id` of every record the cloud knows, deleted ones included. */
  keys(): Promise<Set<string>>;
  subscribe(onChange: () => void, onConnection: (connected: boolean) => void): () => void;
  upload(path: string, blob: Blob, onProgress?: Progress): Promise<void>;
  download(path: string): Promise<Blob>;
  exists(path: string): Promise<boolean>;
}

export type SyncState = "off" | "synced" | "syncing" | "offline" | "pending" | "failed";

export interface SyncFailure {
  key: string;
  message: string;
}

export interface SyncReport {
  state: SyncState;
  /** English text with an optional `{0}`, translated where it is shown. */
  activity: string;
  subject: string;
  progress: number | null;
  pendingChanges: number;
  pendingUploads: number;
  failures: SyncFailure[];
  uploadedFiles: number;
  downloadedChanges: number;
  lastSyncedAt: number;
  realtime: boolean;
  /** The first download for this device has not finished. */
  restoring: boolean;
}

export const IDLE_REPORT: SyncReport = {
  state: "off", activity: "", subject: "", progress: null, pendingChanges: 0, pendingUploads: 0,
  failures: [], uploadedFiles: 0, downloadedChanges: 0, lastSyncedAt: 0, realtime: false, restoring: false,
};
