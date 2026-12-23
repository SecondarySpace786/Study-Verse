export type OcrLanguage = "urd" | "eng" | "ara" | "urd+eng";

/** Recognises text on a page image. Language data is downloaded once, then cached by the browser. */
export async function recognize(image: HTMLCanvasElement, language: OcrLanguage, onProgress?: (fraction: number) => void): Promise<string> {
  const { createWorker, OEM } = await import("tesseract.js");
  const worker = await createWorker(language.split("+"), OEM.LSTM_ONLY, {
    workerPath: "/vendor/tesseract/worker.min.js",
    corePath: "/vendor/tesseract/core",
    logger: ({ status, progress }) => status === "recognizing text" && onProgress?.(progress),
  });
  try {
    return (await worker.recognize(image)).data.text.trim();
  } finally {
    await worker.terminate();
  }
}
