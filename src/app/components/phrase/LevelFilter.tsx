import { useLanguage } from "@/hooks/useLanguage";
import type { LevelKey, LevelOption } from "@/lib/phrase-levels/cefr";

interface LevelFilterProps {
  /** Levels to offer; the filter renders nothing when there are none. */
  options: LevelOption[];
  selected: ReadonlySet<LevelKey>;
  onToggle: (key: LevelKey) => void;
  onClear: () => void;
}

/** Toggle buttons to narrow phrases to one or more CEFR levels. */
export const LevelFilter = ({
  options,
  selected,
  onToggle,
  onClear,
}: LevelFilterProps) => {
  const { t } = useLanguage();
  if (options.length === 0) return null;

  return (
    <div
      role="group"
      aria-label={t.levels.filterLabel}
      className="mb-[22px] flex flex-wrap items-center gap-[6px]"
    >
      <span className="mr-1 text-[13px]" style={{ color: "var(--muted)" }} title={t.levels.hint}>
        {t.levels.label}
      </span>
      <LevelButton label={t.levels.all} active={selected.size === 0} onClick={onClear} />
      {options.map(({ key, count }) => (
        <LevelButton
          key={key}
          label={key === "none" ? t.levels.none : key}
          count={count}
          active={selected.has(key)}
          onClick={() => onToggle(key)}
        />
      ))}
    </div>
  );
};

interface LevelButtonProps {
  label: string;
  count?: number;
  active: boolean;
  onClick: () => void;
}

function LevelButton({ label, count, active, onClick }: LevelButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="cursor-pointer rounded-lg px-3 py-[6px] text-[13px] font-bold transition-colors"
      style={{
        background: active ? "var(--accent)" : "var(--surface)",
        border: `1px solid ${active ? "var(--accent)" : "var(--border)"}`,
        color: active ? "#fff" : "var(--muted)",
      }}
    >
      {label}
      {count != null && <span className="ml-[6px] font-normal">{count}</span>}
    </button>
  );
}
