import type { Metadata } from "next";
import { RevisionView } from "@/components/revision/revision-view";

export const metadata: Metadata = { title: "Revision Center" };

export default function Page() {
  return <RevisionView />;
}
