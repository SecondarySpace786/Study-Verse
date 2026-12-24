import { createClient } from "@supabase/supabase-js";
import { cloudEnabled, publishableKey, supabaseUrl } from "@/services/supabase";

/** True when the request carries a session that Supabase accepts. Server routes only. */
export async function isStudent(request: Request): Promise<boolean> {
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!cloudEnabled || !token) return false;
  const { data } = await createClient(supabaseUrl!, publishableKey!, { auth: { persistSession: false } }).auth.getUser(token);
  return !!data.user;
}
