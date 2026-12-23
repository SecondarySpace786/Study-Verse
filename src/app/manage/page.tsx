import type { Metadata } from "next";
import { ManageView } from "@/components/books/manage-view";

export const metadata: Metadata = { title: "Manage Books" };

export default function Page() {
  return <ManageView />;
}
