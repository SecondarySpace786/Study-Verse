import type { Metadata } from "next";
import { Suspense } from "react";
import { QuizzesView } from "@/components/tests/quizzes-view";

export const metadata: Metadata = { title: "Tests and Quizzes" };

export default function Page() {
  return (
    <Suspense>
      <QuizzesView />
    </Suspense>
  );
}
