import { fromMetadata, type ProfileEdit, type ProfileRow, type ProfileUser } from "@/lib/profile";
import { useProfileStore } from "@/stores/profile";

export interface ProfileGateway {
  load: (userId: string) => Promise<ProfileRow | null>;
  save: (userId: string, changes: ProfileEdit) => Promise<ProfileRow>;
  watch: (userId: string, onChange: () => void) => () => void;
}

/** A name or picture kept on this device before profiles existed. */
export interface LocalProfile {
  read: (userId: string) => Promise<ProfileEdit>;
}

export function profileController(gateway: ProfileGateway, local: LocalProfile) {
  let active = "";
  let unwatch: (() => void) | undefined;
  const store = () => useProfileStore.getState();
  const fail = (error: unknown) => store().set({ problem: error instanceof Error ? error.message : String((error as { message?: string })?.message ?? error) });

  /** Replies that arrive after the account changed are dropped. */
  async function refresh(userId = active): Promise<void> {
    if (!userId) return;
    try {
      let row = await gateway.load(userId);
      if (active !== userId) return;
      if (row) {
        const kept = await local.read(userId);
        const adopt = Object.fromEntries(Object.entries(kept).filter(([key, value]) => value && row![key as keyof ProfileEdit] === null));
        if (Object.keys(adopt).length) row = await gateway.save(userId, adopt);
      }
      if (active === userId) store().set({ row, problem: "" });
    } catch (error) {
      if (active === userId) fail(error);
    }
  }

  function stop(): void {
    unwatch?.();
    unwatch = undefined;
    active = "";
  }

  return {
    refresh: () => refresh(),
    signIn(user: ProfileUser): Promise<void> {
      const changedAccount = store().userId !== user.id;
      if (changedAccount) store().reset();
      store().set({ userId: user.id, email: user.email ?? "", google: fromMetadata(user) });
      if (active === user.id) return Promise.resolve();
      stop();
      active = user.id;
      unwatch = gateway.watch(user.id, () => void refresh(user.id));
      return refresh(user.id);
    },
    signOut(): void {
      stop();
      store().reset();
    },
    async edit(changes: ProfileEdit): Promise<void> {
      const userId = active;
      if (!userId) throw new Error("Sign in to change your profile.");
      const row = await gateway.save(userId, changes);
      if (active === userId) store().set({ row, problem: "" });
    },
  };
}
