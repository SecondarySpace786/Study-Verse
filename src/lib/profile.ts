/** `full_name` and `avatar_url` come from Google. The custom columns are the student's own choices and win. */
export interface ProfileRow {
  full_name: string | null;
  avatar_url: string | null;
  custom_name: string | null;
  /** Null means use the Google picture; an empty string means no picture. */
  custom_avatar: string | null;
}

export type ProfileEdit = Partial<Pick<ProfileRow, "custom_name" | "custom_avatar">>;

export interface ProfileUser {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
}

export interface ProfileState {
  userId: string;
  email: string;
  google: { name: string; avatar: string };
  row: ProfileRow | null;
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const picture = (value: unknown) => (/^(https:|data:image\/)/.test(text(value)) ? text(value) : "");

export function fromMetadata(user: ProfileUser): ProfileState["google"] {
  const meta = user.user_metadata ?? {};
  return { name: text(meta.full_name) || text(meta.name), avatar: picture(meta.avatar_url) || picture(meta.picture) };
}

export function displayProfile({ email, google, row }: ProfileState) {
  return {
    email,
    name: text(row?.custom_name) || text(row?.full_name) || google.name,
    avatar: typeof row?.custom_avatar === "string" ? picture(row.custom_avatar) : picture(row?.avatar_url) || google.avatar,
  };
}
