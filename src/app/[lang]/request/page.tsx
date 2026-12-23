import type { Metadata } from "next";
import { Suspense } from "react";

import { getDictionary } from "@/lib/i18n/dictionaries";
import { toTargetLanguage } from "@/lib/i18n/languages";

import RequestPageClient from "./RequestPageClient";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/request">): Promise<Metadata> {
  const { lang } = await params;
  const { meta } = getDictionary(toTargetLanguage(lang)).requests;
  return { title: meta.title, description: meta.description };
}

export default function RequestPage() {
  // The form reads `?url=`, which a prerendered page can't know.
  return (
    <Suspense>
      <RequestPageClient />
    </Suspense>
  );
}
