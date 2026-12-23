import type { Metadata } from "next";
import { ChaptersView } from "@/components/books/chapters-view";

export const metadata: Metadata = { title: "Chapters" };

export default function Page() {
  return <ChaptersView />;
}
