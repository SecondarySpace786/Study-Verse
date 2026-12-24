import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { getBookBlob, MissingPdfError } from "@/services/pdf";
import { downloadTextbook } from "@/services/supabase";
import type { Book } from "@/types";

vi.mock("@/services/supabase", () => ({ downloadTextbook: vi.fn(), authHeaders: async () => ({ Authorization: "Bearer token" }) }));

// Stands in for PDF.js: a file containing "broken" has a PDF header but cannot be parsed.
vi.mock("pdfjs-dist", () => ({
  GlobalWorkerOptions: {},
  getDocument: ({ data }: { data: Uint8Array }) => ({
    promise: new TextDecoder().decode(data).includes("broken")
      ? Promise.reject(Object.assign(new Error("Invalid PDF structure."), { name: "InvalidPDFException" }))
      : Promise.resolve({ numPages: 1, getPage: async () => ({}), loadingTask: { destroy: async () => undefined } }),
  }),
}));

const pdf = (label: string) => new Blob([`%PDF-1.7 ${label}`], { type: "application/pdf" });
const html = () => new Blob(["<!doctype html><p>Sign in</p>"], { type: "text/html" });
const book = { id: "civ", title: "Civics", bundledUrl: "/textbooks/civics.pdf" } as Book;

const cloud = vi.mocked(downloadTextbook);
const bundled = (response: () => Response) => vi.stubGlobal("fetch", vi.fn(async () => response()));
const text = async (b: Book = book) => (await getBookBlob(b)).text();

beforeEach(async () => {
  await Promise.all([db.files.clear(), db.books.clear(), db.notes.clear()]);
  cloud.mockReset().mockResolvedValue(null);
  bundled(() => new Response(null, { status: 404 }));
});

describe("choosing a textbook PDF", () => {
  it("prefers the saved copy, then cloud storage, then the bundled file", async () => {
    cloud.mockResolvedValue(pdf("cloud"));
    bundled(() => new Response(pdf("bundled")));
    await db.files.put({ id: "civ", blob: pdf("saved"), name: "civics.pdf" });
    expect(await text()).toContain("saved");
    expect(cloud).not.toHaveBeenCalled();

    await db.files.clear();
    expect(await text()).toContain("cloud");

    await db.files.clear();
    cloud.mockResolvedValue(null);
    expect(await text()).toContain("bundled");
  });

  it.each([
    ["an HTML page", async () => html()],
    ["an empty file", async () => new Blob([])],
    ["a damaged PDF", async () => pdf("broken")],
    ["a failed request", async () => Promise.reject(new Error("Storage: not found"))],
  ])("moves on from %s in cloud storage", async (_, result) => {
    cloud.mockImplementation(result);
    bundled(() => new Response(pdf("bundled")));
    expect(await text()).toContain("bundled");
  });

  it("requests the bundled book from an address download managers ignore", async () => {
    bundled(() => new Response(pdf("bundled")));
    await getBookBlob(book);
    expect(fetch).toHaveBeenCalledWith("/book-data/civics", { headers: { Authorization: "Bearer token" } });
  });

  it("asks for an upload when a download manager empties the response", async () => {
    bundled(() => new Response(null, { status: 204 }));
    cloud.mockResolvedValue(new Blob([]));
    await expect(getBookBlob(book)).rejects.toThrow(MissingPdfError);
    await expect(getBookBlob(book)).rejects.toThrow(/cloud storage: rejected, empty file; bundled file: rejected, HTTP 204/);
    expect(await db.files.count()).toBe(0);
  });

  it("replaces a damaged saved textbook and keeps study data", async () => {
    await db.files.put({ id: "civ", blob: html(), name: "civics.pdf" });
    await db.notes.put({ id: "n1", bookId: "civ" } as never);
    cloud.mockResolvedValue(pdf("cloud"));
    expect(await text()).toContain("cloud");
    expect(await (await db.files.get("civ"))!.blob.text()).toContain("cloud");
    expect(await db.notes.count()).toBe(1);
  });

  it("never removes or replaces a PDF the student uploaded", async () => {
    await db.files.put({ id: "civ", blob: pdf("broken"), name: "mine.pdf" });
    cloud.mockResolvedValue(pdf("cloud"));
    await expect(getBookBlob({ ...book, fingerprint: "mine" })).rejects.toThrow("uploaded");
    expect(await db.files.count()).toBe(1);
  });
});
