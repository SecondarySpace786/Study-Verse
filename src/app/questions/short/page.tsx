import type { Metadata } from "next";
import { Suspense } from "react";
import { QuestionsView } from "@/components/exercises/questions-view";

export const metadata: Metadata = { title: "Short Questions" };

export default function Page() {
  return (
    <Suspense>
      <QuestionsView page="short" />
    </Suspense>
  );
}
