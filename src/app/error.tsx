"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { tr } from "@/lib/i18n";
import { EmptyState } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <EmptyState icon={TriangleAlert} title={tr("This page stopped working")} body={tr("Your books and notes are safe on this device. Reload the page to carry on.")}>
      <Button onClick={reset}><RotateCcw /> {tr("Reload page")}</Button>
      <Button variant="soft" asChild><a href="/dashboard">{tr("Go to dashboard")}</a></Button>
    </EmptyState>
  );
}
