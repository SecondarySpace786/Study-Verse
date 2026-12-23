import type { Metadata } from "next";
import { BackupView } from "@/components/settings/backup-view";

export const metadata: Metadata = { title: "Data Backup" };

export default function Page() {
  return <BackupView />;
}
