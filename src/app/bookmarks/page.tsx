import type { Metadata } from "next";
import { BookmarksView } from "@/components/lists/reading-views";

export const metadata: Metadata = { title: "Bookmarks" };

export default function Page() {
  return <BookmarksView />;
}
