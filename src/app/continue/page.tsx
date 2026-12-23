import type { Metadata } from "next";
import { ContinueView } from "@/components/lists/reading-views";

export const metadata: Metadata = { title: "Continue Reading" };

export default function Page() {
  return <ContinueView />;
}
