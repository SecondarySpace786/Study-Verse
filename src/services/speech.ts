import { hasUrdu } from "@/lib/text";

/** Browser speech: free, but the voices available depend on the device. */
export function speak(text: string, rate = 1, onEnd?: () => void): void {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = hasUrdu(text) ? "ur-PK" : "en-GB";
  utterance.rate = rate;
  if (onEnd) utterance.onend = onEnd;
  speechSynthesis.speak(utterance);
}

export const stopSpeaking = () => window.speechSynthesis?.cancel();

interface Recognition {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
}

type RecognitionConstructor = new () => Recognition;

/** Returns a stop function, or null where the browser has no speech recognition. */
export function listen(lang: "ur-PK" | "en-US", onText: (text: string) => void, onEnd: (error?: string) => void): (() => void) | null {
  const source = window as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  const Engine = source.SpeechRecognition ?? source.webkitSpeechRecognition;
  if (!Engine) return null;
  const recognition = new Engine();
  let failure: string | undefined;
  recognition.lang = lang;
  recognition.interimResults = true;
  recognition.onresult = (event) => onText(Array.from(event.results, (result) => result[0].transcript).join(""));
  recognition.onerror = (event) => (failure = event.error);
  recognition.onend = () => onEnd(failure);
  recognition.start();
  return () => recognition.stop();
}
