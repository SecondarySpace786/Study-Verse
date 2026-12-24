import { confirm } from "@/components/ui/confirm";
import { tr } from "@/lib/i18n";
import { signOutAccount } from "@/services/session";

/** Signs out, asking first if some changes have not reached the cloud. */
export function signOut(): Promise<void> {
  return signOutAccount((waiting) =>
    confirm({
      title: tr("Some changes are not synced yet"),
      body: tr("{0} changes could not be uploaded. If you sign out now they stay on this device, and only your account can open them when you sign in here again.", waiting || 1),
      action: tr("Sign out anyway"),
      danger: true,
    }),
  );
}
