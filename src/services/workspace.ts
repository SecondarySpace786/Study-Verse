import Dexie from "dexie";
import { selectDatabase, StudyDatabase } from "@/lib/db";
import { chooseDatabase, LEGACY_DATABASE } from "@/lib/workspace";
import { useProfileStore } from "@/stores/profile";
import { useSettings } from "@/stores/settings";

const settingsKey = (userId: string) => `studyverse-settings:${userId}`;
const profileKey = (userId: string) => `studyverse-profile:${userId}`;
const LEGACY_SETTINGS = "studyverse-settings";

/** Older data has one owner at most. It is read without ever showing it to anyone else. */
async function legacyOwner(): Promise<{ exists: boolean; owner: string }> {
  if (!(await Dexie.exists(LEGACY_DATABASE))) return { exists: false, owner: "" };
  const legacy = new StudyDatabase(LEGACY_DATABASE);
  try {
    return { exists: true, owner: String((await legacy.meta.get("syncOwner"))?.value ?? "") };
  } finally {
    legacy.close();
  }
}

/** Points the database, settings and profile cache at one account. Call before showing any page. */
export async function openWorkspace(userId: string, email: string): Promise<StudyDatabase> {
  const legacy = await legacyOwner();
  const name = chooseDatabase({ userId, email, legacyOwner: legacy.owner, legacyClaim: legacy.exists ? (process.env.NEXT_PUBLIC_LEGACY_DATA_OWNER ?? "") : "" });
  const database = selectDatabase(name);

  const older = localStorage.getItem(LEGACY_SETTINGS);
  if (name === LEGACY_DATABASE && older && !localStorage.getItem(settingsKey(userId))) {
    localStorage.setItem(settingsKey(userId), older);
    localStorage.removeItem(LEGACY_SETTINGS);
  }
  useSettings.persist.setOptions({ name: settingsKey(userId) });
  useProfileStore.persist.setOptions({ name: profileKey(userId) });
  localStorage.removeItem("studyverse-profile");
  await Promise.all([useSettings.persist.rehydrate(), useProfileStore.persist.rehydrate()]);
  return database;
}

/** Removes the account's copy from this device. Only call when everything is in the cloud. */
export async function removeWorkspace(database: StudyDatabase, userId: string): Promise<void> {
  await database.delete();
  for (const key of [settingsKey(userId), profileKey(userId), "studyverse-reminders", "studyverse-theme"]) localStorage.removeItem(key);
}
