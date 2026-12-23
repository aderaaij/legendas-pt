import type { CardStudy } from "@/types/spaced-repetition";

export interface CardProgress {
  progressPercentage: number;
  state: CardStudy["state"];
  isLearned: boolean;
}

/** 0–100, from FSRS stability (max 60), reviews (max 30), state and lapses. */
export function progressPercentage(study: CardStudy): number {
  const stability = Math.min((study.stability || 0) / 10, 1) * 60;
  const reviews = Math.min((study.reps || 0) / 10, 1) * 30;
  const lapsePenalty = Math.min((study.lapses || 0) / 5, 1) * 10;
  const stateBonus =
    study.state === "Review" ? 10 : study.state === "Learning" ? 5 : 0;
  return Math.min(100, Math.max(0, stability + reviews + stateBonus - lapsePenalty));
}

/** "Learned" = in Review with decent stability after a few reviews. */
export function isLearned(study: CardStudy): boolean {
  return (
    study.state === "Review" &&
    (study.stability || 0) >= 2 &&
    (study.reps || 0) >= 3
  );
}

const reviewedAt = (study: CardStudy) =>
  study.last_review ? Date.parse(study.last_review) : 0;

const studyKey = (study: CardStudy) =>
  `${study.user_id}:${study.phrase_id}:${study.study_direction}`;

/**
 * Add rows to a store holding one row per user, phrase and direction. The
 * later review wins whatever order the rows arrive in, so a slow load can't
 * overwrite a review saved in the meantime.
 */
export function mergeCardStudies(
  current: ReadonlyMap<string, CardStudy>,
  incoming: CardStudy[]
): Map<string, CardStudy> {
  const merged = new Map(current);
  for (const study of incoming) {
    const existing = merged.get(studyKey(study));
    if (!existing || reviewedAt(study) >= reviewedAt(existing)) {
      merged.set(studyKey(study), study);
    }
  }
  return merged;
}

/**
 * One user's progress per phrase. A phrase has a row per study direction but
 * its card shows a single progress: the direction reviewed last wins, so the
 * card always reflects the session just played. On a tie, recognition
 * ("pt-en") wins.
 */
export function progressByPhrase(
  studies: Iterable<CardStudy>,
  userId: string
): Map<string, CardProgress> {
  const shown = new Map<string, CardStudy>();
  for (const study of studies) {
    if (study.user_id !== userId) continue;
    const other = shown.get(study.phrase_id);
    const lead = other ? reviewedAt(study) - reviewedAt(other) : 1;
    if (lead > 0 || (lead === 0 && study.study_direction === "pt-en")) {
      shown.set(study.phrase_id, study);
    }
  }
  return new Map(
    [...shown].map(([phraseId, study]) => [
      phraseId,
      {
        progressPercentage: progressPercentage(study),
        state: study.state,
        isLearned: isLearned(study),
      },
    ])
  );
}
