import type { Metadata } from "next";
import { ResultsView } from "@/components/tests/results-view";

export const metadata: Metadata = { title: "Test Results" };

export default function Page() {
  return <ResultsView />;
}
