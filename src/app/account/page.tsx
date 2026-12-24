import type { Metadata } from "next";
import { AccountView } from "@/components/account/account-view";

export const metadata: Metadata = { title: "Account & Sync" };

export default function Page() {
  return <AccountView />;
}
