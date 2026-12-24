import { toMinutes } from "@/lib/planner";
import { addDays, dayKey } from "@/lib/dates";
import { db } from "@/lib/db";
import { displayLabel } from "@/lib/i18n";
import type { Settings } from "@/stores/settings";

export async function askNotificationPermission(): Promise<boolean> {
  if (!("Notification" in window)) return false;
  return (await Notification.requestPermission()) === "granted";
}

export async function notify(title: string, body: string, url: string): Promise<void> {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const registration = await navigator.serviceWorker?.getRegistration();
  const options = { body, icon: "/icons/icon-192.png", tag: title, data: { url } };
  if (registration) await registration.showNotification(title, options);
  else new Notification(title, options);
}

const SENT_KEY = "studyverse-reminders";

function firstTime(key: string, today: string): boolean {
  let sent: { day: string; keys: string[] } = { day: today, keys: [] };
  try {
    const stored = JSON.parse(localStorage.getItem(SENT_KEY) ?? "null");
    if (stored?.day === today && Array.isArray(stored.keys)) sent = stored;
  } catch {
    localStorage.removeItem(SENT_KEY);
  }
  if (sent.keys.includes(key)) return false;
  localStorage.setItem(SENT_KEY, JSON.stringify({ day: today, keys: [...sent.keys, key] }));
  return true;
}

/** Browsers only allow this while StudyVerse is open, so it runs every minute from the shell. */
export async function checkReminders(settings: Settings): Promise<void> {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const now = new Date();
  const today = dayKey(now);
  const minute = now.getHours() * 60 + now.getMinutes();
  const subjects = await db.subjects.toArray();

  if (settings.remindStudy) {
    const tasks = await db.tasks.where({ day: today }).filter((t) => !t.done).toArray();
    for (const task of tasks) {
      const wait = toMinutes(task.start) - minute;
      if (wait <= 5 && wait > -5 && firstTime(task.id, today)) await notify("Time to study", `${task.start}  ${displayLabel(task.title, subjects)}`, "/planner");
    }
  }
  if (settings.remindRevision) {
    const due = await db.chapters.where("nextRevision").belowOrEqual(today).count();
    if (due && firstTime("revision", today)) await notify("Revision is due", `${due} ${due === 1 ? "chapter is" : "chapters are"} ready to revise.`, "/revision");
  }
  if (settings.remindExams) {
    const exams = await db.exams.where("day").between(today, addDays(today, 3), true, true).toArray();
    for (const exam of exams) if (firstTime(exam.id, today)) await notify("Exam coming up", `${displayLabel(exam.title, subjects)}: ${exam.day === today ? "today" : exam.day}`, "/planner");
  }
}
