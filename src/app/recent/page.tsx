import type { Metadata } from "next";
import { RecentView } from "@/components/lists/reading-views";

export const metadata: Metadata = { title: "Recently Opened" };

export default function Page() {
  return <RecentView />;
}
