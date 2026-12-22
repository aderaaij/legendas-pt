"use client";

import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";

import { RequestForm } from "./RequestForm";

export default function RequestPageClient() {
  const { user, loading } = useAuth();
  const { t } = useLanguage();

  return (
    <main
      className="min-h-screen px-5 py-10 md:px-10"
      style={{ background: "var(--bg)", color: "var(--text)" }}
    >
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display mb-3 text-[40px] uppercase leading-none">
          {t.requests.title}
        </h1>
        <p className="mb-8" style={{ color: "var(--muted)" }}>
          {t.requests.intro}
        </p>

        {user ? (
          <RequestForm key={user.id} userId={user.id} />
        ) : (
          <p
            className="rounded-[var(--radius-lg)] p-6"
            style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
          >
            {loading ? t.common.loading : t.requests.signIn}
          </p>
        )}
      </div>
    </main>
  );
}
