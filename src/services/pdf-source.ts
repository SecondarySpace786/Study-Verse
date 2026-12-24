/** One place a PDF can come from. `load` returns null when it has nothing and throws to explain a failure. */
export interface PdfSource {
  name: string;
  load: () => Promise<Blob | null>;
  /** Called when the source handed over data that is not a usable PDF. */
  discard?: () => Promise<void>;
}

export class InvalidPdfError extends Error {}

/** PDF readers accept a header anywhere in the first kilobyte. */
export async function checkSignature(blob: Blob): Promise<void> {
  if (!blob.size) throw new InvalidPdfError("empty file");
  if (!(await blob.slice(0, 1024).text()).includes("%PDF-")) throw new InvalidPdfError(`no PDF signature (${blob.size} bytes, ${blob.type || "unknown type"})`);
}

/** Tries each source in turn and returns the first one that `open` accepts. */
export async function firstValidPdf<T>(sources: PdfSource[], open: (blob: Blob) => Promise<T>, log: (message: string) => void) {
  for (const source of sources) {
    let blob: Blob | null = null;
    try {
      blob = await source.load();
      if (!blob) {
        log(`${source.name}: nothing here`);
        continue;
      }
      await checkSignature(blob);
      const doc = await open(blob);
      log(`${source.name}: valid, ${blob.size} bytes`);
      return { blob, doc, source: source.name };
    } catch (error) {
      // Signed URLs carry their token in the query string.
      log(`${source.name}: rejected, ${(error instanceof Error ? error.message : String(error)).replace(/\?\S+/g, "?…")}`);
      if (blob && isCorrupt(error)) await source.discard?.();
    }
  }
  return null;
}

/** Errors that mean the bytes are bad, as opposed to the reader failing to start. */
function isCorrupt(error: unknown): boolean {
  return error instanceof InvalidPdfError || ["InvalidPDFException", "FormatError"].includes((error as Error)?.name);
}
