import type { Metadata } from "next";
import { SurahIndex } from "@/components/index/surah-index";

export const metadata: Metadata = { title: "Sourates" };

export default function SouratesPage() {
  return <SurahIndex />;
}
