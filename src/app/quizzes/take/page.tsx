import type { Metadata } from "next";
import { Suspense } from "react";
import { TakeView } from "@/components/tests/take-view";

export const metadata: Metadata = { title: "Test" };

export default function Page() {
  return (
    <Suspense>
      <TakeView />
    </Suspense>
  );
}
