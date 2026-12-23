import type { Metadata } from "next";
import { Suspense } from "react";
import { QuestionsView } from "@/components/exercises/questions-view";

export const metadata: Metadata = { title: "Long Questions" };

export default function Page() {
  return (
    <Suspense>
      <QuestionsView page="long" />
    </Suspense>
  );
}
