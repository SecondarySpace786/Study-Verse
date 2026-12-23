import type { Metadata } from "next";
import { ProgressView } from "@/components/analytics/progress-view";

export const metadata: Metadata = { title: "Progress Tracking" };

export default function Page() {
  return <ProgressView />;
}
