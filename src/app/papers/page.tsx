import type { Metadata } from "next";
import { PapersView } from "@/components/papers/papers-view";

export const metadata: Metadata = { title: "Paper Generator" };

export default function Page() {
  return <PapersView />;
}
