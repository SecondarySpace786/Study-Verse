const MESSAGES: Record<string, string> = {
  invalid_credentials: "The email or password is not correct.",
  email_not_confirmed: "Confirm your email address first.",
  user_already_exists: "An account with this email already exists.",
  weak_password: "Choose a stronger password.",
  same_password: "Choose a password you have not used for this account.",
  signup_disabled: "New accounts are turned off. Ask the person who runs StudyVerse.",
  over_email_send_rate_limit: "Too many attempts. Wait a minute and try again.",
  over_request_rate_limit: "Too many attempts. Wait a minute and try again.",
};

export function authMessage(error: { code?: string; name?: string; message: string }): string {
  if (error.name === "AuthRetryableFetchError") return "Cannot reach the server. Check your connection and any ad blocker or download manager.";
  return MESSAGES[error.code ?? ""] ?? error.message;
}
