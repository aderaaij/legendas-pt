"use client";

import SeriesRequestRow from "./SeriesRequestRow";
import { useOpenSeriesRequests } from "./useOpenSeriesRequests";

interface SeriesRequestsProps {
  /** Open the series importer with this URL filled in. */
  onImport: (url: string) => void;
}

/** Admin: series users asked for. Nothing is imported until you do it. */
export default function SeriesRequests({ onImport }: SeriesRequestsProps) {
  const { requests, closingId, error, close } = useOpenSeriesRequests();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <p className="text-sm" style={{ color: "var(--muted)" }}>
        Series users asked for that have subtitles. Open one in the importer to
        preview and import it, then mark it as added.
      </p>

      {error && (
        <p role="alert" className="text-sm" style={{ color: "var(--accent2)" }}>
          {error}
        </p>
      )}
      {!requests && !error && (
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          Loading requests…
        </p>
      )}
      {requests?.length === 0 && <p>No open requests.</p>}
      {requests && requests.length > 0 && (
        <ul className="space-y-3">
          {requests.map((request) => (
            <SeriesRequestRow
              key={request.id}
              request={request}
              busy={closingId === request.id}
              onImport={() => onImport(request.url)}
              onClose={(status) => close(request.id, status)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
