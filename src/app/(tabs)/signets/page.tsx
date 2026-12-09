import type { Metadata } from "next";
import { Bookmarks } from "@/components/bookmarks";

export const metadata: Metadata = { title: "Signets" };

export default function SignetsPage() {
  return <Bookmarks />;
}
