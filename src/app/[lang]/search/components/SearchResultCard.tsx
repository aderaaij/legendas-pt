import Link from "next/link";

import type { PhraseSearchResult } from "@/lib/db/phrase-search";
import { episodeCode, episodeSlugPart, generateShowSlug } from "@/utils/slugify";

/** A matching phrase, linking to the episode it was heard in. */
export function SearchResultCard({ result }: { result: PhraseSearchResult }) {
  const { season, episode_number: episode } = result;
  // Episode pages are addressed by season and number; without them, link to
  // the show.
  const hasEpisode = season != null && episode != null;
  const showPath = `/${generateShowSlug(result.show_name)}`;

  return (
    <Link
      href={hasEpisode ? `${showPath}/${episodeSlugPart(season, episode)}` : showPath}
      prefetch={false}
      className="block rounded-[var(--radius)] p-4 transition-opacity hover:opacity-80"
      style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
    >
      <div className="grid gap-1 md:grid-cols-2 md:gap-3">
        <div className="text-[15px] font-bold leading-snug">{result.phrase}</div>
        <div
          lang="en"
          className="text-[13.5px] leading-snug"
          style={{ color: "var(--muted)" }}
        >
          {result.translation}
        </div>
      </div>
      <div className="mt-2 text-[12.5px] font-semibold" style={{ color: "var(--muted)" }}>
        {result.show_name}
        {hasEpisode && ` · ${episodeCode(season, episode)}`}
        {result.episode_title && ` · ${result.episode_title}`}
      </div>
    </Link>
  );
}
