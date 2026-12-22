import type { Metadata } from "next";
import { Suspense } from "react";

import { getDictionary } from "@/lib/i18n/dictionaries";
import { toTargetLanguage } from "@/lib/i18n/languages";
import SearchPageClient from "./components/SearchPageClient";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/search">): Promise<Metadata> {
  const { lang } = await params;
  const { meta } = getDictionary(toTargetLanguage(lang)).search;
  return { title: meta.title, description: meta.description };
}

export default async function SearchPage({
  params,
}: PageProps<"/[lang]/search">) {
  const { lang } = await params;
  const t = getDictionary(toTargetLanguage(lang)).search;

  return (
    <main
      className="mx-auto min-h-screen max-w-4xl px-5 py-8 md:px-10"
      style={{ color: "var(--text)" }}
    >
      <h1 className="mb-2 text-3xl font-extrabold">{t.title}</h1>
      <p className="mb-6 text-[15px]" style={{ color: "var(--muted)" }}>
        {t.intro}
      </p>
      {/* The query lives in the URL, which a prerendered page can't know. */}
      <Suspense>
        <SearchPageClient />
      </Suspense>
    </main>
  );
}
