import { Loader2 } from "lucide-react";

import { fieldInputClassName, fieldInputStyle } from "@/app/components/ui/FormField";
import { useLanguage } from "@/hooks/useLanguage";
import { SERIES_SOURCES } from "@/lib/sources/meta";

import { RequestListItem } from "./RequestListItem";
import { SubmitMessage } from "./SubmitMessage";
import { useSeriesRequests } from "./useSeriesRequests";

/** The request form with the user's earlier requests. Signed-in users only. */
export function RequestForm({ userId }: { userId: string }) {
  const { lang, t } = useLanguage();
  const { url, setUrl, submitting, outcome, submit, requests } =
    useSeriesRequests(userId);
  const example = Object.values(SERIES_SOURCES).find((s) => s.language === lang);

  return (
    <>
      <form
        className="space-y-4 rounded-[var(--radius-lg)] p-6"
        style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div>
          <label htmlFor="request-url" className="mb-2 block text-sm font-medium">
            {t.requests.urlLabel}
          </label>
          <input
            id="request-url"
            type="url"
            required
            maxLength={500}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={example?.exampleUrl}
            aria-describedby="request-url-hint"
            readOnly={submitting}
            className={fieldInputClassName}
            style={fieldInputStyle}
          />
          <p
            id="request-url-hint"
            className="mt-2 text-xs"
            style={{ color: "var(--muted)" }}
          >
            {t.requests.urlHint}
          </p>
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
          style={{ background: "var(--accent)" }}
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {submitting ? t.requests.checking : t.requests.submit}
        </button>
        {/* Always mounted, so screen readers announce what appears in it. */}
        <div role="status">{outcome && <SubmitMessage outcome={outcome} />}</div>
      </form>

      {requests.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-xl font-extrabold">{t.requests.mineHeading}</h2>
          <ul className="space-y-2">
            {requests.map((request) => (
              <RequestListItem key={request.id} request={request} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
