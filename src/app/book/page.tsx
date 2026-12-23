import type { Metadata } from "next";
import { Suspense } from "react";
import { BookView } from "@/components/books/book-view";

export const metadata: Metadata = { title: "Book" };

export default function Page() {
  return (
    <Suspense>
      <BookView />
    </Suspense>
  );
}
