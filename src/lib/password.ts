/** Supabase hashes passwords with bcrypt, which reads at most 72 bytes. */
export const MAX_PASSWORD = 72;
const MIN_PASSWORD = 12;

export type RuleId = "length" | "upper" | "lower" | "number" | "special" | "match";

export interface Rule {
  id: RuleId;
  label: string;
  ok: boolean;
}

/** The special characters Supabase Auth counts. */
const SPECIAL = "!@#$%^&*()_+-=[]{};':\"|<>?,./`~";
const hasSpecial = (password: string) => [...password].some((c) => SPECIAL.includes(c) || c === "\\");

/** Rules for new passwords only. Signing in never checks them. */
export function checkPassword(password: string, confirm?: string): Rule[] {
  const rules: Rule[] = [
    { id: "length", label: "At least 12 characters", ok: password.length >= MIN_PASSWORD },
    { id: "upper", label: "At least one uppercase letter", ok: /[A-Z]/.test(password) },
    { id: "lower", label: "At least one lowercase letter", ok: /[a-z]/.test(password) },
    { id: "number", label: "At least one number", ok: /[0-9]/.test(password) },
    { id: "special", label: "At least one special character", ok: hasSpecial(password) },
  ];
  if (confirm !== undefined) rules.push({ id: "match", label: "Passwords match", ok: !!password && password === confirm });
  return rules;
}

export interface PasswordReport {
  /** 0 is very weak and 4 is very strong. */
  score: 0 | 1 | 2 | 3 | 4;
  /** False for common or predictable passwords, even ones that satisfy every rule. */
  acceptable: boolean;
}

let estimator: Promise<(password: string) => number> | undefined;

/** The dictionaries are large, so they load only on pages that create passwords. */
async function loadEstimator() {
  const [{ ZxcvbnFactory }, common, english] = await Promise.all([import("@zxcvbn-ts/core"), import("@zxcvbn-ts/language-common"), import("@zxcvbn-ts/language-en")]);
  const zxcvbn = new ZxcvbnFactory({
    dictionary: { ...common.dictionary, ...english.dictionary, local: ["pakistan", "punjab", "lahore", "studyverse", "student"] },
    graphs: common.adjacencyGraphs,
    useLevenshteinDistance: true,
  });
  return (password: string) => zxcvbn.check(password).score;
}

export async function passwordReport(password: string): Promise<PasswordReport> {
  const score = (await (estimator ??= loadEstimator()))(password) as PasswordReport["score"];
  return { score, acceptable: score >= 3 };
}

const SETS = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnopqrstuvwxyz", "23456789", "!@#$%^&*()-_=+[]{}?"];

/** An unbiased number below `limit`, from the operating system's secure generator. */
function randomBelow(limit: number): number {
  const ceiling = Math.floor(2 ** 32 / limit) * limit;
  const value = new Uint32Array(1);
  do crypto.getRandomValues(value);
  while (value[0] >= ceiling);
  return value[0] % limit;
}

export function generatePassword(length = 16): string {
  const all = SETS.join("");
  const chars = [...SETS, ...Array<string>(length - SETS.length).fill(all)].map((set) => set[randomBelow(set.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}
