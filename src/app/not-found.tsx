"use client";

import { Compass } from "lucide-react";
import Link from "next/link";
import { tr } from "@/lib/i18n";
import { EmptyState } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <EmptyState icon={Compass} title={tr("There is no page here")} body={tr("The link may be old. Your library and dashboard are one step away.")}>
      <Button asChild><Link href="/dashboard">{tr("Go to dashboard")}</Link></Button>
      <Button variant="soft" asChild><Link href="/library">{tr("Open library")}</Link></Button>
    </EmptyState>
  );
}
