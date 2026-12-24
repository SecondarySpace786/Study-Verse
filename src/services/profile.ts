import type { SupabaseClient } from "@supabase/supabase-js";
import type { ProfileRow } from "@/lib/profile";
import type { ProfileGateway } from "@/services/profile-controller";

const COLUMNS = "full_name,avatar_url,custom_name,custom_avatar";

export function supabaseProfiles(client: SupabaseClient): ProfileGateway {
  return {
    async load(userId) {
      const { data, error } = await client.from("profiles").select(COLUMNS).eq("id", userId).maybeSingle();
      if (error) throw error;
      return data as ProfileRow | null;
    },
    async save(userId, changes) {
      const { data, error } = await client.from("profiles").update(changes).eq("id", userId).select(COLUMNS).single();
      if (error) throw error;
      return data as ProfileRow;
    },
    watch(userId, onChange) {
      const channel = client
        .channel(`profile:${userId}`)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${userId}` }, onChange)
        .subscribe();
      return () => void client.removeChannel(channel);
    },
  };
}
