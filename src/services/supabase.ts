import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** The publishable key is safe in the browser: Row Level Security decides what it can reach. */
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Cloud features are optional: without these variables the app stays local only. */
export const cloudEnabled = !!supabaseUrl && !!publishableKey;

// Kept on the global object so that hot reloading does not create a second auth client.
const shared = globalThis as { studyverseSupabase?: SupabaseClient };

export function supabase(): SupabaseClient {
  if (!cloudEnabled) throw new Error("Cloud sync is not configured.");
  return (shared.studyverseSupabase ??= createClient(supabaseUrl!, publishableKey!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }));
}

/** Proves to this app's own server routes who is asking. */
export async function authHeaders(): Promise<Record<string, string>> {
  if (!cloudEnabled) return {};
  const { data } = await supabase().auth.getSession();
  return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
}

export async function downloadTextbook(file: string): Promise<Blob | null> {
  if (!cloudEnabled) return null;
  const { data: auth } = await supabase().auth.getSession();
  if (!auth.session) throw new Error("not signed in, so cloud textbooks cannot be read");
  const { data, error } = await supabase().storage.from("textbooks").download(file);
  if (error) throw new Error(error.message);
  return data;
}

/** The student's own uploaded PDF, or null without a signed-in cloud account. */
export async function downloadOwnPdf(bookId: string): Promise<Blob | null> {
  if (!cloudEnabled) return null;
  const { data: auth } = await supabase().auth.getSession();
  if (!auth.session) return null;
  const { data, error } = await supabase().storage.from("user-files").download(`${auth.session.user.id}/files/${encodeURIComponent(bookId)}/blob`);
  if (error) throw new Error(error.message);
  return data;
}
