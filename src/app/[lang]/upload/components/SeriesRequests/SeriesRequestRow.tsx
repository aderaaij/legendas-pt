import { Check, ExternalLink, Globe, X } from "lucide-react";

import { LANGUAGES } from "@/lib/i18n/languages";
import { SERIES_SOURCES } from "@/lib/sources/meta";
import type { SeriesRequest } from "@/types/series-request";
import { formatDate } from "@/utils/formatDate";

interface SeriesRequestRowProps {
  request: SeriesRequest;
  busy: boolean;
  onImport: () => void;
  onClose: (status: "added" | "dismissed") => void;
}

const secondaryButton =
  "flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-50";
const secondaryStyle = {
  border: "1px solid var(--border2)",
  color: "var(--muted)",
};

/** One requested series with the admin's options. */
export default function SeriesRequestRow({
  request,
  busy,
  onImport,
  onClose,
}: SeriesRequestRowProps) {
  const source = SERIES_SOURCES[request.source];

  return (
    <li
      className="flex flex-wrap items-center gap-3 rounded-lg p-4"
      style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}
    >
      <div className="min-w-0 flex-1">
        <a
          href={request.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 font-semibold hover:underline"
        >
          {request.title}
          <ExternalLink className="h-3.5 w-3.5" aria-label="(opens in a new tab)" />
        </a>
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          {LANGUAGES[source.language].flag} {source.label} · requested{" "}
          {formatDate(request.created_at)}
        </p>
      </div>
      <button
        onClick={onImport}
        disabled={busy}
        className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-bold text-white disabled:opacity-50"
        style={{ background: "var(--accent)" }}
      >
        <Globe className="h-4 w-4" />
        Open in importer
      </button>
      <button
        onClick={() => onClose("added")}
        disabled={busy}
        className={secondaryButton}
        style={secondaryStyle}
      >
        <Check className="h-4 w-4" />
        Mark as added
      </button>
      <button
        onClick={() => onClose("dismissed")}
        disabled={busy}
        className={secondaryButton}
        style={secondaryStyle}
      >
        <X className="h-4 w-4" />
        Dismiss
      </button>
    </li>
  );
}
