"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { notify, checkReminders } from "@/services/reminders";
import { startStudyTicker } from "@/services/study-time";
import { useFocus } from "@/stores/focus";
import { currentSettings, useSettings } from "@/stores/settings";
import { ALL_ROUTES } from "@/data/nav";

function chime(): void {
  const audio = new AudioContext();
  [660, 880, 1175].forEach((frequency, i) => {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const at = audio.currentTime + i * 0.16;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.18, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(at);
    oscillator.stop(at + 0.55);
  });
  setTimeout(() => void audio.close(), 1500);
}

/** Loads every page and heavy module once, so all of them work later without internet. */
async function warmOfflineCache(): Promise<void> {
  const registration = await navigator.serviceWorker.ready;
  registration.active?.postMessage({ type: "warm", routes: ALL_ROUTES });
  await Promise.allSettled([
    import("pdfjs-dist"),
    import("recharts"),
    import("tesseract.js"),
    import("@/components/notes/note-editor"),
    fetch("/vendor/pdfjs/pdf.worker.min.mjs"),
  ]);
}

export function BackgroundJobs() {
  useEffect(() => startStudyTicker(() => useFocus.getState().running && useFocus.getState().phase === "focus"), []);

  useEffect(() => {
    if (!useFocus.getState().running) useFocus.getState().reset();
    const timer = setInterval(() => {
      const finished = useFocus.getState().tick(Date.now());
      if (!finished) return;
      const { focusSound, remindFocus } = useSettings.getState();
      const message = finished === "focus" ? "Focus session complete. Take a break." : "Break over. Ready for the next session?";
      if (focusSound) chime();
      toast.success(message);
      if (remindFocus) void notify("StudyVerse timer", message, "/focus");
    }, 500);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const run = () => void checkReminders(currentSettings());
    run();
    const timer = setInterval(run, 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js")
      .then(() => setTimeout(() => void warmOfflineCache(), 4000))
      .catch((error: unknown) => console.warn("Offline support is unavailable.", error));
    void navigator.storage?.persist?.();
  }, []);

  return null;
}
