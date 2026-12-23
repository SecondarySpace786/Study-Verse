import type { Metadata } from "next";
import { PastPapersView } from "@/components/lists/reading-views";

export const metadata: Metadata = { title: "Past Papers" };

export default function Page() {
  return <PastPapersView />;
}
