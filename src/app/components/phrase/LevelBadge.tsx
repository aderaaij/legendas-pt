import { useLanguage } from "@/hooks/useLanguage";
import type { CefrLevel } from "@/lib/phrase-levels/cefr";

/** A phrase's CEFR level, as a small tag on its card. */
export const LevelBadge = ({ level }: { level: CefrLevel }) => {
  const { t } = useLanguage();
  return (
    <span
      className="rounded-md px-[6px] py-[2px] text-[11px] font-bold leading-[1.3]"
      style={{
        background: "var(--surface2)",
        border: "1px solid var(--border)",
        color: "var(--muted)",
      }}
      title={t.levels.hint}
    >
      <span className="sr-only">{t.levels.label} </span>
      {level}
    </span>
  );
};
