import { describe, expect, it } from "vitest";
import { CHUNK, resumableUpload } from "@/lib/sync/resumable";

function server() {
  let received = 0;
  let failAt = 1;
  const calls: string[] = [];
  const fetcher = (async (url: string, init: RequestInit) => {
    calls.push(init.method!);
    if (init.method === "POST") return new Response(null, { status: 201, headers: { Location: "/upload/1" } });
    if (init.method === "PATCH") {
      if (--failAt === -1) throw new TypeError("Failed to fetch");
      received += (init.body as Blob).size;
    }
    return new Response(null, { status: 204, headers: { "Upload-Offset": String(received) } });
  }) as unknown as typeof fetch;
  return { fetcher, calls, received: () => received };
}

const memory = () => {
  const values = new Map<string, string>();
  return { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => void values.set(k, v), removeItem: (k: string) => void values.delete(k) };
};

describe("resumableUpload", () => {
  it("continues an interrupted upload where it stopped", async () => {
    const cloud = server();
    const request = { endpoint: "https://cloud.test/upload", headers: async () => ({}), bucket: "user-files", path: "u/files/a/blob", blob: new Blob([new Uint8Array(CHUNK + 10)]), memory: memory(), fetcher: cloud.fetcher };

    await expect(resumableUpload(request)).rejects.toThrow("Failed to fetch");
    await resumableUpload(request);

    expect(cloud.received()).toBe(CHUNK + 10);
    expect(cloud.calls).toEqual(["POST", "PATCH", "PATCH", "HEAD", "PATCH"]);
  });
});
