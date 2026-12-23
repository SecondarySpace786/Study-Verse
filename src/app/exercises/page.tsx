import type { Metadata } from "next";
import { Suspense } from "react";
import { ExercisesView } from "@/components/exercises/exercises-view";

export const metadata: Metadata = { title: "Exercises" };

export default function Page() {
  return (
    <Suspense>
      <ExercisesView />
    </Suspense>
  );
}
