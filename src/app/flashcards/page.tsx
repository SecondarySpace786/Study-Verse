import type { Metadata } from "next";
import { Suspense } from "react";
import { FlashcardsView } from "@/components/flashcards/flashcards-view";

export const metadata: Metadata = { title: "Flashcards" };

export default function Page() {
  return (
    <Suspense>
      <FlashcardsView />
    </Suspense>
  );
}
