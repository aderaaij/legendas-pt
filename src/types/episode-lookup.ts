/** What `GET /api/episode-lookup` answers; read by the browser extension. */

/** `path` values are paths on this site, e.g. "/o-americano/s01e02". */
export interface LookupShow {
  name: string;
  path: string;
}

export interface LookupEssential {
  id: string;
  expression: string;
  translation: string;
}

export interface LookupPhrase {
  id: string;
  phrase: string;
  translation: string;
}

export type EpisodeLookupResult =
  | {
      status: "episode";
      show: LookupShow;
      episode: { season: number; number: number; title: string | null; path: string };
      essentials: LookupEssential[];
      phrases: LookupPhrase[];
    }
  /** The series is in the library, but we can't tell which episode this is. */
  | { status: "series"; show: LookupShow }
  /** Not in the library; `requestPath` is the request form with the address filled in. */
  | { status: "none"; requestPath: string };

export interface EpisodeLookupError {
  error: "invalid_url" | "invalid_parameter" | "unavailable";
}
