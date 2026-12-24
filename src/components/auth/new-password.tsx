"use client";

import { Check, Copy, RefreshCw, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PasswordField } from "@/components/auth/password-field";
import { Button } from "@/components/ui/button";
import { tr } from "@/lib/i18n";
import { checkPassword, generatePassword, MAX_PASSWORD, passwordReport, type PasswordReport, type Rule } from "@/lib/password";
import { cn } from "@/lib/utils";

const LEVELS = [
  { label: "Very weak", bar: "bg-red-500", text: "text-red-600 dark:text-red-400" },
  { label: "Weak", bar: "bg-orange-500", text: "text-orange-600 dark:text-orange-400" },
  { label: "Fair", bar: "bg-yellow-500", text: "text-yellow-700 dark:text-yellow-400" },
  { label: "Strong", bar: "bg-blue-500", text: "text-blue-600 dark:text-blue-400" },
  { label: "Very strong", bar: "bg-green-500", text: "text-green-600 dark:text-green-400" },
];

/** State of a password being chosen: the value, its confirmation and whether it may be submitted. */
export function useNewPassword() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [checked, setChecked] = useState<{ password: string; report: PasswordReport }>();
  useEffect(() => {
    if (!password) return;
    let stale = false;
    void passwordReport(password).then((report) => !stale && setChecked({ password, report }));
    return () => void (stale = true);
  }, [password]);

  const rules = checkPassword(password, confirm);
  const report = password && checked?.password === password ? checked.report : undefined;
  const tooLong = new TextEncoder().encode(password).length > MAX_PASSWORD;
  return { password, setPassword, confirm, setConfirm, rules, report, tooLong, ready: rules.every((r) => r.ok) && !!report?.acceptable && !tooLong };
}

export function NewPasswordFields({ state, label = "Password" }: { state: ReturnType<typeof useNewPassword>; label?: string }) {
  const { password, confirm, rules, report, tooLong } = state;
  const strong = rules.filter((r) => r.id !== "match").every((r) => r.ok) && !tooLong;
  const match = rules.find((r) => r.id === "match")!.ok;
  const generate = () => {
    const made = generatePassword();
    state.setPassword(made);
    state.setConfirm(made);
  };
  const copy = () => void navigator.clipboard.writeText(password).then(() => toast.success(tr("Password copied")), () => toast.error(tr("Could not copy. Show the password and copy it yourself.")));
  return (
    <>
      <PasswordField label={label} name="new-password" autoComplete="new-password" required value={password} onValue={state.setPassword} valid={password ? strong && report?.acceptable !== false : undefined}>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button variant="soft" size="sm" onClick={generate}>{password ? <RefreshCw /> : <Sparkles />} {password ? tr("Regenerate") : tr("Generate strong password")}</Button>
          {password && <Button variant="ghost" size="sm" onClick={copy}><Copy /> {tr("Copy")}</Button>}
        </div>
        {password && <Strength password={password} report={report} />}
        <Checklist rules={rules.filter((r) => r.id !== "match")} typing={!!password} />
        {tooLong && <p role="alert" className="mt-1 text-xs font-medium text-bad">{tr("Use 72 characters or fewer.")}</p>}
        {strong && report && !report.acceptable && <p role="alert" className="mt-1 text-xs font-medium text-bad">{tr("This password is common or easy to guess. Avoid names, words and patterns like 1234.")}</p>}
      </PasswordField>
      <PasswordField label="Confirm password" name="confirm-password" autoComplete="new-password" required value={confirm} onValue={state.setConfirm} valid={confirm ? match : undefined}>
        {confirm && <p aria-live="polite" className={cn("mt-1.5 text-xs font-medium", match ? "text-good" : "text-bad")}>{match ? tr("Passwords match") : tr("Passwords do not match")}</p>}
      </PasswordField>
    </>
  );
}

function Strength({ password, report }: { password: string; report?: PasswordReport }) {
  const level = report ? LEVELS[report.score] : undefined;
  return (
    <div className="mt-3" aria-live="polite">
      <div role="meter" aria-label={tr("Password strength")} aria-valuemin={0} aria-valuemax={4} aria-valuenow={report?.score ?? 0} aria-valuetext={level && tr(level.label)} className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full transition-all duration-500", level?.bar)} style={{ width: report ? `${(report.score + 1) * 20}%` : 0 }} />
      </div>
      <p className="mt-1.5 flex justify-between gap-3 text-xs">
        <span className={cn("font-bold", level?.text)}>{level ? tr(level.label) : tr("Checking")}</span>
        <span className="text-ink-soft">{tr("{0} characters", password.length)}</span>
      </p>
      {report && report.score < 4 && password.length < 16 && <p className="text-xs text-ink-soft">{tr("Longer passwords are stronger.")}</p>}
    </div>
  );
}

function Checklist({ rules, typing }: { rules: Rule[]; typing: boolean }) {
  return (
    <ul className="mt-2 grid gap-x-3 gap-y-1 text-xs sm:grid-cols-2">
      {rules.map((rule) => (
        <li key={rule.id} className={cn("flex items-center gap-1.5", rule.ok ? "text-good" : typing ? "text-bad" : "text-ink-soft")}>
          {rule.ok ? <Check className="size-3.5 shrink-0" /> : <X className="size-3.5 shrink-0" />}
          <span>{tr(rule.label)}</span>
          <span className="sr-only">{rule.ok ? tr("done") : tr("missing")}</span>
        </li>
      ))}
    </ul>
  );
}
