import type { Metadata } from "next";
import { Suspense } from "react";
import { Reader } from "@/components/reader/reader";

export const metadata: Metadata = { title: "Lecture" };

export default function ReadPage() {
  return (
    <Suspense fallback={<div className="h-dvh" />}>
      <Reader />
    </Suspense>
  );
}
