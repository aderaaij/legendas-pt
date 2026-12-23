"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Search, Upload } from "lucide-react";

import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { AuthModal } from "./AuthModal";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { UserDropdown } from "../common/UserDropdown";

type Theme = "noir" | "warm";

// The inline script in the layout sets data-theme before paint; read it from
// the DOM via an external store so the toggle label stays in sync without an
// effect (and without a hydration mismatch — the server snapshot is "noir").
function subscribeTheme(callback: () => void) {
  window.addEventListener("themechange", callback);
  return () => window.removeEventListener("themechange", callback);
}
function getThemeSnapshot(): Theme {
  return (document.documentElement.getAttribute("data-theme") as Theme) || "noir";
}
function getThemeServerSnapshot(): Theme {
  return "noir";
}

export function Navigation() {
  const { user, isAdmin, isAuthenticated, signOut } = useAuth();
  const { t } = useLanguage();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<"login" | "signup">(
    "login"
  );
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getThemeServerSnapshot
  );

  const toggleTheme = () => {
    const next: Theme = theme === "noir" ? "warm" : "noir";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("cena-theme", next);
    } catch {
      /* ignore storage failures (private mode) */
    }
    window.dispatchEvent(new Event("themechange"));
  };

  const openAuthModal = (mode: "login" | "signup") => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  return (
    <>
      <nav
        className="sticky top-0 z-40 flex items-center gap-3 px-5 sm:gap-6 py-4 md:px-10"
        style={{
          background:
            "linear-gradient(180deg, rgba(8,8,10,.95), rgba(8,8,10,.55) 70%, transparent)",
          backdropFilter: "blur(6px)",
        }}
      >
        <Link href="/" className="flex items-center gap-3">
          <span
            className="grid h-[30px] w-[30px] place-items-center rounded-[7px]"
            style={{
              background: "var(--accent)",
              boxShadow: "0 6px 16px -4px var(--accent)",
            }}
          >
            <span className="block h-[9px] w-[13px] rounded-[2px] border-2 border-white" />
          </span>
          <span
            className="font-display text-[21px] tracking-[0.16em]"
            style={{ color: "var(--text)" }}
          >
            CENA
          </span>
        </Link>

        <div className="ml-3 hidden items-center gap-6 sm:flex">
          <Link
            href="/"
            className="text-sm font-semibold"
            style={{ color: "var(--text)" }}
          >
            {t.nav.library}
          </Link>
          <Link
            href="/request"
            className="text-sm font-semibold"
            style={{ color: "var(--muted)" }}
          >
            {t.requests.navLink}
          </Link>
        </div>

        <div className="flex-1" />

        <Link
          href="/search"
          title={t.search.title}
          aria-label={t.search.title}
          className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-lg"
          style={{ border: "1px solid var(--border2)", color: "var(--muted)" }}
        >
          <Search className="h-[17px] w-[17px]" />
        </Link>

        <LanguageSwitcher />

        <button
          onClick={toggleTheme}
          title={t.nav.toggleTheme}
          className="flex items-center gap-2 rounded-full px-3 py-[7px] text-[12.5px] font-semibold"
          style={{ border: "1px solid var(--border2)", color: "var(--muted)" }}
        >
          <span
            className="h-[9px] w-[9px] rounded-full"
            style={{
              background: "var(--accent)",
              boxShadow: "0 0 0 3px color-mix(in srgb, var(--accent) 25%, transparent)",
            }}
          />
          {theme === "warm" ? "Cinema" : "Noir"}
        </button>

        {isAdmin && (
          <Link
            href="/upload"
            title={t.nav.upload}
            className="grid h-[34px] w-[34px] place-items-center rounded-lg"
            style={{ border: "1px solid var(--border2)", color: "var(--muted)" }}
          >
            <Upload className="h-[17px] w-[17px]" />
          </Link>
        )}

        {isAuthenticated ? (
          <UserDropdown user={user} isAdmin={isAdmin} onSignOut={signOut} />
        ) : (
          <div className="flex items-center gap-2">
            <button
              onClick={() => openAuthModal("login")}
              className="px-3 py-2 text-sm font-medium"
              style={{ color: "var(--muted)" }}
            >
              {t.nav.login}
            </button>
            <button
              onClick={() => openAuthModal("signup")}
              className="rounded-lg px-4 py-2 text-sm font-bold text-white"
              style={{ background: "var(--accent)" }}
            >
              {t.nav.signup}
            </button>
          </div>
        )}
      </nav>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        defaultMode={authModalMode}
      />
    </>
  );
}
