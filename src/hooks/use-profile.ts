import { displayProfile } from "@/lib/profile";
import { useProfileStore } from "@/stores/profile";
import { useSettings } from "@/stores/settings";

/** The account's profile when signed in, otherwise the name and photo kept on this device. */
export function useProfile() {
  const account = useProfileStore();
  const { name, photo } = useSettings();
  if (!account.userId) return { signedIn: false, name: name.trim(), avatar: photo, email: "", hasCustomAvatar: false, problem: "" };
  return { signedIn: true, ...displayProfile(account), hasCustomAvatar: typeof account.row?.custom_avatar === "string", problem: account.problem };
}
