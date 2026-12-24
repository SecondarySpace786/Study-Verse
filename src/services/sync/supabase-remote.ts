import type { SupabaseClient } from "@supabase/supabase-js";
import type { RemoteStore, SyncRecord } from "@/lib/sync/types";

const PAGE = 500;
/** Commits can land slightly out of sequence order, so each pull re-reads a short tail. */
const OVERLAP = 50;
const BUCKET = "user-files";

interface RecordRow {
  tbl: string;
  id: string;
  data: Record<string, unknown> | null;
  updated_at: number;
  deleted: boolean;
  seq: number;
}

export class SupabaseRemote implements RemoteStore {
  constructor(
    private readonly client: SupabaseClient,
    private readonly userId: string,
  ) {}

  async push(records: SyncRecord[]): Promise<void> {
    if (!records.length) return;
    // Another tab may have signed in as someone else while this upload was being prepared.
    const { data: auth } = await this.client.auth.getSession();
    if (auth.session?.user.id !== this.userId) throw new Error("The signed-in account changed.");
    const rows = records.map((r) => ({ user_id: this.userId, tbl: r.table, id: r.id, data: r.data, updated_at: r.updatedAt, deleted: r.deleted }));
    const { error } = await this.client.rpc("push_records", { rows });
    if (error) throw error;
  }

  async pull(cursor: number) {
    const records: SyncRecord[] = [];
    let after = Math.max(0, cursor - OVERLAP);
    for (;;) {
      const { data, error } = await this.client.from("records").select("tbl,id,data,updated_at,deleted,seq").eq("user_id", this.userId).gt("seq", after).order("seq").limit(PAGE);
      if (error) throw error;
      const rows = data as RecordRow[];
      records.push(...rows.map((r) => ({ table: r.tbl, id: r.id, data: r.data, updatedAt: r.updated_at, deleted: r.deleted })));
      after = rows.at(-1)?.seq ?? after;
      if (rows.length < PAGE) return { records, cursor: Math.max(cursor, after) };
    }
  }

  subscribe(onChange: () => void, onConnection: (connected: boolean) => void) {
    const channel = this.client
      .channel(`records:${this.userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "records", filter: `user_id=eq.${this.userId}` }, onChange)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") onConnection(true);
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") onConnection(false);
      });
    return () => void this.client.removeChannel(channel);
  }

  async upload(path: string, blob: Blob) {
    const { error } = await this.client.storage.from(BUCKET).upload(path, blob, { upsert: true, contentType: blob.type || "application/octet-stream" });
    if (error) throw error;
  }

  async download(path: string) {
    const { data, error } = await this.client.storage.from(BUCKET).download(path);
    if (error) throw error;
    return data;
  }
}
