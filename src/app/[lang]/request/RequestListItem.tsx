import { useLanguage } from "@/hooks/useLanguage";
import type { SeriesRequest } from "@/types/series-request";

/** One of the user's own requests, with where it stands. */
export function RequestListItem({ request }: { request: SeriesRequest }) {
  const { t } = useLanguage();
  const { open, added, dismissed } = t.requests.statuses;
  const label = { open, added, dismissed }[request.status as "open" | "added" | "dismissed"];

  return (
    <li
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-4 py-3"
      style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
    >
      <a
        href={request.url}
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold hover:underline"
      >
        {request.title}
      </a>
      <span
        className="text-sm"
        style={{ color: request.status === "added" ? "var(--green)" : "var(--muted)" }}
      >
        {label}
      </span>
    </li>
  );
}
