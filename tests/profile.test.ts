import { beforeEach, describe, expect, it } from "vitest";
import { displayProfile, fromMetadata, type ProfileEdit, type ProfileRow, type ProfileUser } from "@/lib/profile";
import { profileController, type LocalProfile, type ProfileGateway } from "@/services/profile-controller";
import { useProfileStore } from "@/stores/profile";

const user = (id: string, meta: Record<string, unknown> = {}): ProfileUser => ({ id, email: `${id}@example.com`, user_metadata: meta });
const row = (changes: Partial<ProfileRow> = {}): ProfileRow => ({ full_name: null, avatar_url: null, custom_name: null, custom_avatar: null, ...changes });
const shown = () => displayProfile(useProfileStore.getState());

class FakeGateway implements ProfileGateway {
  rows = new Map<string, ProfileRow>();
  gate: Promise<void> = Promise.resolve();
  watched: string[] = [];
  async load(id: string) {
    await this.gate;
    return this.rows.get(id) ?? null;
  }
  async save(id: string, changes: ProfileEdit) {
    const next = { ...(this.rows.get(id) ?? row()), ...changes };
    this.rows.set(id, next);
    return next;
  }
  watch(id: string) {
    this.watched.push(id);
    return () => void this.watched.splice(this.watched.indexOf(id), 1);
  }
}

const nothingLocal: LocalProfile = { read: async () => ({}) };
let gateway: FakeGateway;

beforeEach(() => {
  gateway = new FakeGateway();
  useProfileStore.getState().reset();
});

describe("reading Google details", () => {
  it("accepts either metadata spelling and only safe picture addresses", () => {
    expect(fromMetadata(user("a", { full_name: "Ayesha Khan", avatar_url: "https://x/a.png" }))).toEqual({ name: "Ayesha Khan", avatar: "https://x/a.png" });
    expect(fromMetadata(user("a", { name: "Ayesha", picture: "https://x/p.png" }))).toEqual({ name: "Ayesha", avatar: "https://x/p.png" });
    expect(fromMetadata(user("a", { avatar_url: "javascript:alert(1)" }))).toEqual({ name: "", avatar: "" });
  });
});

describe("profile of the signed-in account", () => {
  it("shows Google details at once, before the database answers", async () => {
    let open = () => {};
    gateway.gate = new Promise((resolve) => (open = resolve));
    const done = profileController(gateway, nothingLocal).signIn(user("a", { name: "Ayesha", picture: "https://x/p.png" }));
    expect(shown()).toEqual({ name: "Ayesha", email: "a@example.com", avatar: "https://x/p.png" });
    open();
    await done;
  });

  it("keeps a customised name and picture through later Google logins", async () => {
    const profile = profileController(gateway, nothingLocal);
    await profile.signIn(user("a", { name: "Google Name", picture: "https://x/p.png" }));
    await profile.edit({ custom_name: "Ash", custom_avatar: "" });
    profile.signOut();
    await profile.signIn(user("a", { name: "Google Name Changed", picture: "https://x/new.png" }));
    expect(shown()).toMatchObject({ name: "Ash", avatar: "" });
  });

  it("adopts a name typed on this device before accounts had profiles", async () => {
    gateway.rows.set("a", row({ full_name: "Google Name" }));
    await profileController(gateway, { read: async () => ({ custom_name: "Typed Earlier" }) }).signIn(user("a", { name: "Google Name" }));
    expect(gateway.rows.get("a")?.custom_name).toBe("Typed Earlier");
    expect(shown().name).toBe("Typed Earlier");
  });

  it("clears everything on logout", async () => {
    const profile = profileController(gateway, nothingLocal);
    await profile.signIn(user("a", { name: "Ayesha" }));
    profile.signOut();
    expect(shown()).toEqual({ name: "", email: "", avatar: "" });
    expect(gateway.watched).toEqual([]);
  });

  it("never shows a slow reply meant for the previous account", async () => {
    gateway.rows.set("a", row({ custom_name: "First" }));
    let open = () => {};
    gateway.gate = new Promise((resolve) => (open = resolve));
    const profile = profileController(gateway, nothingLocal);
    const first = profile.signIn(user("a"));
    const second = profile.signIn(user("b", { name: "Second" }));
    open();
    await Promise.all([first, second]);
    expect(shown()).toMatchObject({ name: "Second", email: "b@example.com" });
    expect(gateway.watched).toEqual(["b"]);
  });

  it("still shows Google details when the database has no profile table", async () => {
    gateway.load = async () => {
      throw new Error("relation does not exist");
    };
    await profileController(gateway, nothingLocal).signIn(user("a", { name: "Ayesha" }));
    expect(shown().name).toBe("Ayesha");
    expect(useProfileStore.getState().problem).toContain("relation");
  });
});
