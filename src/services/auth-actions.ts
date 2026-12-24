import type { AuthError } from "@supabase/supabase-js";
import { authMessage } from "@/lib/auth-errors";
import { supabase } from "@/services/supabase";

/** Empty on success, otherwise a message for the student. */
type Outcome = Promise<string>;

const link = (path: string) => `${location.origin}${path}`;
const outcome = (error: AuthError | null) => (error ? authMessage(error) : "");

export async function signIn(email: string, password: string): Promise<{ message: string; unconfirmed: boolean }> {
  const { error } = await supabase().auth.signInWithPassword({ email, password });
  return { message: outcome(error), unconfirmed: error?.code === "email_not_confirmed" };
}

export async function signUp(fullName: string, email: string, password: string): Promise<{ message: string; confirmEmail: boolean }> {
  const { data, error } = await supabase().auth.signUp({ email, password, options: { emailRedirectTo: link("/login"), data: { full_name: fullName } } });
  return { message: outcome(error), confirmEmail: !error && !data.session };
}

export async function signInWithGoogle(next: string): Outcome {
  const { error } = await supabase().auth.signInWithOAuth({ provider: "google", options: { redirectTo: link(`/login?next=${encodeURIComponent(next)}`), queryParams: { prompt: "select_account" } } });
  return outcome(error);
}

export async function sendPasswordReset(email: string): Outcome {
  return outcome((await supabase().auth.resetPasswordForEmail(email, { redirectTo: link("/reset-password") })).error);
}

export async function resendConfirmation(email: string): Outcome {
  return outcome((await supabase().auth.resend({ type: "signup", email, options: { emailRedirectTo: link("/login") } })).error);
}

export async function setPassword(password: string): Outcome {
  return outcome((await supabase().auth.updateUser({ password })).error);
}

/** Asks for the current password first, so an unattended browser cannot change it. */
export async function changePassword(email: string, current: string, password: string): Outcome {
  const { error } = await supabase().auth.signInWithPassword({ email, password: current });
  if (error) return error.code === "invalid_credentials" ? "The current password is not correct." : authMessage(error);
  return setPassword(password);
}

/** Accounts created with Google have no password to ask for. */
export async function hasPassword(): Promise<boolean> {
  const { data } = await supabase().auth.getSession();
  return !!data.session?.user.identities?.some((identity) => identity.provider === "email");
}

export async function signOutOtherDevices(): Outcome {
  return outcome((await supabase().auth.signOut({ scope: "others" })).error);
}
