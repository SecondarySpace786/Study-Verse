import type { SupabaseClient } from "@supabase/supabase-js";
import { CHUNK, resumableUpload } from "@/lib/sync/resumable";
import type { Progress, RecordPage, RemoteStore, SyncRecord } from "@/lib/sync/types";

const PAGE = 500;
const BUCKET = "user-files";
const REQUEST_MS = 30_000;
const TRANSFER_MS = 5 * 60_000;

interface RecordRow {
  tbl: string;
  id: string;
  data: Record<string, unknown> | null;
  updated_at: number;
  deleted: boolean;
  seq: number;
}

/** A request that never answers must not leave the app synchronising for ever. */
export function withTimeout<T>(work: PromiseLike<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error("The request timed out.")), ms)));
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

export class SupabaseRemote implements RemoteStore {
  constructor(
    private readonly client: SupabaseClient,
    private readonly userId: string,
    private readonly url: string,
    private readonly key: string,
  ) {}

  async push(records: SyncRecord[]): Promise<void> {
    if (!records.length) return;
    await this.token();
    const rows = records.map((r) => ({ user_id: this.userId, tbl: r.table, id: r.id, data: r.data, updated_at: r.updatedAt, deleted: r.deleted }));
    const { error } = await this.client.rpc("push_records", { rows }).abortSignal(AbortSignal.timeout(REQUEST_MS));
    if (error) throw error;
  }

  async pull(cursor: number): Promise<RecordPage> {
    const { data, error } = await this.client
      .from("records")
      .select("tbl,id,data,updated_at,deleted,seq")
      .eq("user_id", this.userId)
      .gt("seq", cursor)
      .order("seq")
      .limit(PAGE)
      .abortSignal(AbortSignal.timeout(REQUEST_MS));
    if (error) throw error;
    const rows = data as RecordRow[];
    const records = rows.map((r) => ({ table: r.tbl, id: r.id, data: r.data, updatedAt: r.updated_at, deleted: r.deleted }));
    return { records, cursor: rows.at(-1)?.seq ?? cursor, more: rows.length === PAGE };
  }

  async keys() {
    const keys = new Set<string>();
    let after = 0;
    for (;;) {
      const { data, error } = await this.client.from("records").select("tbl,id,seq").eq("user_id", this.userId).gt("seq", after).order("seq").limit(1000).abortSignal(AbortSignal.timeout(REQUEST_MS));
      if (error) throw error;
      for (const row of data) keys.add(`${row.tbl}:${row.id}`);
      if (!data.length) return keys;
      after = data[data.length - 1].seq;
    }
  }

  subscribe(onChange: () => void, onConnection: (connected: boolean) => void) {
    const channel = this.client
      .channel(`records:${this.userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "records", filter: `user_id=eq.${this.userId}` }, onChange)
      .subscribe((status) => onConnection(status === "SUBSCRIBED"));
    return () => void this.client.removeChannel(channel);
  }

  async upload(path: string, blob: Blob, onProgress?: Progress) {
    await this.token();
    if (blob.size > CHUNK) {
      return resumableUpload({
        endpoint: `${this.url}/storage/v1/upload/resumable`,
        headers: async () => ({ authorization: `Bearer ${await this.token()}`, apikey: this.key }),
        bucket: BUCKET,
        path,
        blob,
        memory: localStorage,
        onProgress,
      });
    }
    const sent = this.client.storage.from(BUCKET).upload(path, blob, { upsert: true, contentType: blob.type || "application/octet-stream" });
    const { error } = await withTimeout(sent, TRANSFER_MS);
    if (error) throw error;
  }

  async download(path: string) {
    const { data, error } = await withTimeout(this.client.storage.from(BUCKET).download(path), TRANSFER_MS);
    if (error) throw error;
    return data;
  }

  async exists(path: string) {
    return (await withTimeout(this.client.storage.from(BUCKET).exists(path), REQUEST_MS)).data;
  }

  /** Also guards against another tab having signed in as someone else during a long upload. */
  private async token(): Promise<string> {
    const { data } = await this.client.auth.getSession();
    if (data.session?.user.id !== this.userId) throw new Error("Your session has ended or the account changed. Sign in again.");
    return data.session.access_token;
  }
}
