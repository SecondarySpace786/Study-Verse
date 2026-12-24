import { describe, expect, it } from "vitest";
import { authMessage } from "@/lib/auth-errors";
import { checkPassword, generatePassword, passwordReport } from "@/lib/password";
import { redirectFor, safeNext } from "@/lib/routes";
import { chooseDatabase } from "@/lib/workspace";

const failed = (password: string, confirm?: string) => checkPassword(password, confirm).filter((r) => !r.ok).map((r) => r.id);

describe("password rules", { timeout: 60_000 }, () => {
  it("names exactly what is missing", () => {
    expect(failed("Abc")).toEqual(["length", "number", "special"]);
    expect(failed("abcdefghijkl")).toEqual(["upper", "number", "special"]);
    expect(failed("Mango-River7-Lantern", "Mango-River7-Lanter")).toEqual(["match"]);
    expect(failed("Mango-River7-Lantern", "Mango-River7-Lantern")).toEqual([]);
  });

  it("rejects common and predictable passwords that tick every box", async () => {
    for (const password of ["Password123!", "Qwerty123456!", "Pakistan@1234"]) expect((await passwordReport(password)).acceptable).toBe(false);
    expect((await passwordReport("vT9#qLm2!zRw8&Kp")).acceptable).toBe(true);
  });

  it("generates 16 characters that always satisfy every rule", async () => {
    const made = Array.from({ length: 200 }, () => generatePassword());
    expect(new Set(made).size).toBe(200);
    for (const password of made) {
      expect(password).toHaveLength(16);
      expect(failed(password, password)).toEqual([]);
    }
    expect((await passwordReport(made[0])).acceptable).toBe(true);
  });
});

describe("page access", () => {
  it("sends anyone signed out to the login page and remembers where they were going", () => {
    expect(redirectFor("/dashboard", false)).toBe("/login?next=%2Fdashboard");
    expect(redirectFor("/", false)).toBe("/login");
    for (const path of ["/login", "/register", "/forgot-password", "/reset-password", "/verify-email"]) expect(redirectFor(path, false)).toBeNull();
  });

  it("keeps a signed-in student off the login and register pages", () => {
    expect(redirectFor("/login", true)).toBe("/dashboard");
    expect(redirectFor("/register", true)).toBe("/dashboard");
    expect(redirectFor("/reset-password", true)).toBeNull();
    expect(redirectFor("/reader", true)).toBeNull();
  });

  it("only follows links inside the app after login", () => {
    expect(safeNext("/reader?book=civ&page=85")).toBe("/reader?book=civ&page=85");
    for (const bad of [null, "https://evil.example", "//evil.example", "/\\evil.example", "/login"]) expect(safeNext(bad)).toBe("/dashboard");
  });
});

describe("which local database an account opens", () => {
  const base = { userId: "a", email: "a@x.com", legacyOwner: "", legacyClaim: "" };

  it("gives every account its own", () => {
    expect(chooseDatabase(base)).toBe("studyverse-user-a");
    expect(chooseDatabase({ ...base, userId: "b" })).toBe("studyverse-user-b");
  });

  it("keeps older data with the account that owns it", () => {
    expect(chooseDatabase({ ...base, legacyOwner: "a" })).toBe("studyverse");
    expect(chooseDatabase({ ...base, legacyOwner: "b", legacyClaim: "a@x.com" })).toBe("studyverse-user-a");
  });

  it("never hands unowned data to whoever signs in next, only to the named owner", () => {
    expect(chooseDatabase(base)).not.toBe("studyverse");
    expect(chooseDatabase({ ...base, legacyClaim: "A@X.com" })).toBe("studyverse");
  });
});

describe("sign-in errors", () => {
  it("explains them in plain words", () => {
    expect(authMessage({ code: "invalid_credentials", message: "Invalid login credentials" })).toBe("The email or password is not correct.");
    expect(authMessage({ name: "AuthRetryableFetchError", message: "Failed to fetch" })).toContain("Cannot reach the server");
    expect(authMessage({ message: "Something new" })).toBe("Something new");
  });
});
