"use client";

import { useEffect } from "react";
import { db } from "@/lib/db";
import { supabaseProfiles } from "@/services/profile";
import { profileController, type LocalProfile } from "@/services/profile-controller";
import { cloudEnabled, supabase } from "@/services/supabase";
import { useSettings } from "@/stores/settings";

let controller: ReturnType<typeof profileController> | undefined;

/** The controller exists once cloud features are on. */
export const profiles = () => controller;

/** A name typed here earlier belongs to whoever owns this device's library, never to a second account. */
const localProfile: LocalProfile = {
  async read(userId) {
    const owner = (await db.meta.get("syncOwner"))?.value;
    if (owner && owner !== userId) return {};
    const { name, photo } = useSettings.getState();
    return { custom_name: name.trim().slice(0, 60) || null, custom_avatar: photo || null };
  },
};

export function ProfileSync() {
  useEffect(() => {
    if (!cloudEnabled) return;
    const current = (controller ??= profileController(supabaseProfiles(supabase()), localProfile));
    const { data } = supabase().auth.onAuthStateChange((event, session) => {
      // Supabase calls must not run inside the auth callback itself.
      if (session) return void setTimeout(() => void current.signIn(session.user));
      current.signOut();
      if (event === "SIGNED_OUT") useSettings.getState().set({ name: "", photo: "" });
    });
    const refresh = () => void current.refresh();
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", refresh);
      data.subscription.unsubscribe();
    };
  }, []);
  return null;
}
