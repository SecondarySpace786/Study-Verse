import type { Progress } from "@/lib/sync/types";

/** Supabase accepts no other chunk size for resumable uploads. */
export const CHUNK = 6 * 1024 * 1024;
const TIMEOUT = 2 * 60_000;

export interface ResumableUpload {
  endpoint: string;
  headers: () => Promise<Record<string, string>>;
  bucket: string;
  path: string;
  blob: Blob;
  /** Remembers upload addresses, so an interrupted upload continues after a restart. */
  memory: Pick<Storage, "getItem" | "setItem" | "removeItem">;
  onProgress?: Progress;
  fetcher?: typeof fetch;
}

const base64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));

/** Uploads with the TUS protocol, one chunk at a time. */
export async function resumableUpload({ endpoint, headers, bucket, path, blob, memory, onProgress, fetcher = fetch }: ResumableUpload): Promise<void> {
  const key = `studyverse-upload:${path}:${blob.size}`;
  const send = async (url: string, method: string, extra: Record<string, string>, body?: Blob) =>
    fetcher(url, { method, body, headers: { ...(await headers()), "Tus-Resumable": "1.0.0", ...extra }, signal: AbortSignal.timeout(TIMEOUT) });
  const refuse = async (response: Response) => {
    const detail = response.status === 413 ? "The file is larger than the cloud storage limit." : await response.text();
    throw new Error(`Upload failed (${response.status}). ${detail}`.trim());
  };

  let url = memory.getItem(key);
  let offset = 0;
  if (url) {
    const found = await send(url, "HEAD", {});
    if (found.ok) offset = Number(found.headers.get("Upload-Offset"));
    else url = null;
  }
  if (!url) {
    const metadata = { bucketName: bucket, objectName: path, contentType: blob.type || "application/octet-stream" };
    const created = await send(endpoint, "POST", {
      "x-upsert": "true",
      "Upload-Length": String(blob.size),
      "Upload-Metadata": Object.entries(metadata).map(([name, value]) => `${name} ${base64(value)}`).join(","),
    });
    const location = created.headers.get("Location");
    if (!created.ok || !location) await refuse(created);
    url = new URL(location!, endpoint).href;
    memory.setItem(key, url);
  }

  while (offset < blob.size) {
    onProgress?.(offset / blob.size);
    const sent = await send(url, "PATCH", { "Upload-Offset": String(offset), "Content-Type": "application/offset+octet-stream" }, blob.slice(offset, offset + CHUNK));
    if (!sent.ok) await refuse(sent);
    offset = Number(sent.headers.get("Upload-Offset"));
  }
  onProgress?.(1);
  memory.removeItem(key);
}
