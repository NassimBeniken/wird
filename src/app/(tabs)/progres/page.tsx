import type { Metadata } from "next";
import { ProgressView } from "@/components/progress-view";

export const metadata: Metadata = { title: "Progrès" };

export default function ProgresPage() {
  return <ProgressView />;
}
