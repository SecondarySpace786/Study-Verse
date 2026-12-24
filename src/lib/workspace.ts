/** The database used before accounts had their own. */
export const LEGACY_DATABASE = "studyverse";

export interface WorkspaceChoice {
  userId: string;
  email: string;
  /** Account recorded as the owner of the legacy database, or empty. */
  legacyOwner: string;
  /** Email allowed to claim unowned legacy data, set by whoever runs the app. */
  legacyClaim: string;
}

export function chooseDatabase({ userId, email, legacyOwner, legacyClaim }: WorkspaceChoice): string {
  const claimed = !legacyOwner && !!legacyClaim && legacyClaim.toLowerCase() === email.toLowerCase();
  return legacyOwner === userId || claimed ? LEGACY_DATABASE : `${LEGACY_DATABASE}-user-${userId}`;
}
