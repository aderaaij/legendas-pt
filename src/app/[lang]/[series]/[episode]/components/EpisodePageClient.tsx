"use client";

import { useRef, useState, useMemo } from "react";
import { FileText, Grid3X3, List } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

import { ExtractedPhrase, Show, Episode } from "@/lib/supabase";
import { episodeCode } from "@/utils/slugify";
import AnkiExporter from "@/app/components/phrase/AnkiExporter";
import { useAuth } from "@/hooks/useAuth";
import { useFavorites } from "@/hooks/useFavorites";
import { useLanguage } from "@/hooks/useLanguage";
import { toTargetLanguage } from "@/lib/i18n/languages";
import { useCardProgress } from "./useCardProgress";
import { useLevelFilter } from "./useLevelFilter";
import { PhraseCard } from "@/app/components/phrase/PhraseCard";
import { LevelFilter } from "@/app/components/phrase/LevelFilter";
import { SuggestTranslationModal } from "@/app/components/phrase/SuggestTranslation";
import { SuggestTranslationButton } from "@/app/components/phrase/SuggestTranslation/SuggestTranslationButton";
import {
  PhraseSortAndFilter,
  SortOption,
  FilterOption,
} from "@/app/components/phrase/PhraseSortAndFilter";
import { SpacedRepetitionGame } from "@/app/components/study/SpacedRepetitionGame";
import { EssentialsSession } from "@/app/components/study/EssentialsSession";
import type { EpisodeEssential } from "@/types/essentials";
import { EpisodeInfoSection } from "./EpisodeInfoSection";
import { useEssentialsProgress } from "./useEssentialsProgress";
import { useTranslationSuggestions } from "./useTranslationSuggestions";

interface EpisodePageClientProps {
  show: Show;
  episode: Episode;
  phrases: ExtractedPhrase[];
  essentials: EpisodeEssential[];
  series: string;
  episodeSlug: string;
}

export default function EpisodePageClient({
  show,
  episode,
  phrases,
  essentials,
}: EpisodePageClientProps) {
  const [sortOption, setSortOption] = useState<SortOption>("none");
  const [filterOption, setFilterOption] = useState<FilterOption>("all");
  const [selectedPhrases, setSelectedPhrases] = useState<Set<string>>(
    new Set(phrases.map((p) => p.id))
  );
  const [isExportMode, setIsExportMode] = useState(false);
  const [showStudyGame, setShowStudyGame] = useState(false);
  const [showEssentials, setShowEssentials] = useState(false);
  const {
    options: levelOptions,
    selected: selectedLevels,
    levelPhrases,
    toggle: toggleLevel,
    clear: clearLevels,
  } = useLevelFilter(phrases);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const { isAuthenticated } = useAuth();
  const { t } = useLanguage();
  // The phrases' language (the show's), as opposed to the UI language `t`.
  const contentLang = toTargetLanguage(show.language);
  const { isFavorite, toggleFavorite } = useFavorites();
  const { getProgressForPhrase, recordStudy } = useCardProgress(
    phrases.map((p) => p.id)
  );
  const {
    knownIds,
    recordReview,
    ready: essentialsReady,
  } = useEssentialsProgress(
    essentials.map((e) => e.id)
  );
  const suggestions = useTranslationSuggestions(episode.id);
  const [suggestingFor, setSuggestingFor] = useState<ExtractedPhrase | null>(null);
  const suggestOpenerRef = useRef<HTMLElement | null>(null);
  const episodeTitle = `${episodeCode(episode.season, episode.episode_number)}${
    episode.title ? ` — ${episode.title}` : ""
  }`;

  const handleToggleFavorite = async (phraseId: string): Promise<void> => {
    const result = await toggleFavorite(phraseId);
    if (result?.error) {
      console.error("Error toggling favorite:", result.error);
    }
  };

  const openSuggestion = (phrase: ExtractedPhrase, opener: HTMLElement) => {
    // Remembered so focus returns to the card when the modal closes.
    suggestOpenerRef.current = opener;
    setSuggestingFor(phrase);
  };

  const filteredAndSortedPhrases = useMemo(() => {
    let filtered = levelPhrases;

    if (filterOption === "favorites") {
      filtered = levelPhrases.filter((phrase) => isFavorite(phrase.id));
    }

    if (sortOption === "alphabetical") {
      filtered = [...filtered].sort((a, b) => a.phrase.localeCompare(b.phrase));
    } else if (sortOption === "reverse-alphabetical") {
      filtered = [...filtered].sort((a, b) => b.phrase.localeCompare(a.phrase));
    } else if (sortOption === "progress-high") {
      filtered = [...filtered].sort((a, b) => {
        const progressA = getProgressForPhrase(a.id)?.progressPercentage || 0;
        const progressB = getProgressForPhrase(b.id)?.progressPercentage || 0;
        return progressB - progressA;
      });
    } else if (sortOption === "progress-low") {
      filtered = [...filtered].sort((a, b) => {
        const progressA = getProgressForPhrase(a.id)?.progressPercentage || 0;
        const progressB = getProgressForPhrase(b.id)?.progressPercentage || 0;
        return progressA - progressB;
      });
    }

    return filtered;
  }, [levelPhrases, sortOption, filterOption, isFavorite, getProgressForPhrase]);

  const handlePhraseToggle = (phraseId: string) => {
    setSelectedPhrases((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(phraseId)) {
        newSet.delete(phraseId);
      } else {
        newSet.add(phraseId);
      }
      return newSet;
    });
  };

  const handleSelectAll = () =>
    setSelectedPhrases(new Set(filteredAndSortedPhrases.map((p) => p.id)));
  const handleDeselectAll = () => setSelectedPhrases(new Set());

  const handleEnterExportMode = () => {
    setIsExportMode(true);
    setSelectedPhrases(new Set(filteredAndSortedPhrases.map((p) => p.id)));
  };

  const handleExitExportMode = () => {
    setIsExportMode(false);
    setSelectedPhrases(new Set());
  };

  const selectedPhrasesData = phrases.filter((p) => selectedPhrases.has(p.id));
  const ankiPhrases = selectedPhrasesData.map((phrase) => ({
    phrase: phrase.phrase,
    translation: phrase.translation,
    frequency: 1,
  }));

  const viewToggleClass = "grid h-8 w-8 place-items-center rounded-md transition-colors";

  return (
    <div className="min-h-screen" style={{ background: "var(--bg)", color: "var(--text)" }}>
      <EpisodeInfoSection
        show={show}
        episode={episode}
        phrases={phrases}
        essentialsCount={essentials.length}
        knownEssentials={knownIds.size}
        essentialsReady={essentialsReady}
        onStartStudy={() => setShowStudyGame(true)}
        onStartEssentials={() => setShowEssentials(true)}
      />

      <section className="px-5 pb-[60px] pt-1 md:px-10">
        {phrases.length > 0 ? (
          <>
            <div className="mb-[22px] flex flex-wrap items-center gap-3">
              <h2 className="text-[22px] font-extrabold tracking-[-0.01em]">
                {t.episode.phrasesHeading}
              </h2>
              <span
                className="rounded-full px-[11px] py-1 text-[12px] font-bold"
                style={{
                  background: "var(--surface2)",
                  border: "1px solid var(--border)",
                  color: "var(--muted)",
                }}
              >
                {t.common.phraseCount(phrases.length)}
              </span>
              <div className="flex-1" />

              <PhraseSortAndFilter
                onSortChange={setSortOption}
                onFilterChange={setFilterOption}
                currentSort={sortOption}
                currentFilter={filterOption}
                totalPhrases={phrases.length}
                filteredPhrases={filteredAndSortedPhrases.length}
              />

              <div
                className="flex items-center gap-1 rounded-lg p-1"
                style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
              >
                <button
                  onClick={() => setViewMode("grid")}
                  className={viewToggleClass}
                  style={{
                    background: viewMode === "grid" ? "var(--surface2)" : "transparent",
                    color: viewMode === "grid" ? "var(--text)" : "var(--muted)",
                  }}
                  title={t.episode.gridView}
                >
                  <Grid3X3 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setViewMode("list")}
                  className={viewToggleClass}
                  style={{
                    background: viewMode === "list" ? "var(--surface2)" : "transparent",
                    color: viewMode === "list" ? "var(--text)" : "var(--muted)",
                  }}
                  title={t.episode.listView}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>

              {!isExportMode && (
                <AnkiExporter
                  phrases={ankiPhrases}
                  language={contentLang}
                  isExportMode={false}
                  onEnterExportMode={handleEnterExportMode}
                />
              )}
            </div>

            <LevelFilter
              options={levelOptions}
              selected={selectedLevels}
              onToggle={toggleLevel}
              onClear={clearLevels}
            />

            {isExportMode && (
              <div className="mb-6">
                <AnkiExporter
                  phrases={ankiPhrases}
                  language={contentLang}
                  isExportMode
                  onExitExportMode={handleExitExportMode}
                  selectedCount={selectedPhrases.size}
                  totalCount={filteredAndSortedPhrases.length}
                  onSelectAll={handleSelectAll}
                  onDeselectAll={handleDeselectAll}
                />
              </div>
            )}

            {filteredAndSortedPhrases.length > 0 ? (
              <AnimatePresence mode="wait">
                <motion.div
                  key={viewMode}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.3 }}
                  className={
                    viewMode === "grid"
                      ? "grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3"
                      : "space-y-2"
                  }
                >
                  {filteredAndSortedPhrases.map((phrase, index) => {
                    const progressData = getProgressForPhrase(phrase.id);
                    return (
                      <motion.div
                        key={phrase.id || index}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, delay: index * 0.02, ease: "easeOut" }}
                        className={viewMode === "grid" ? "h-full" : ""}
                      >
                        <PhraseCard
                          phrase={phrase}
                          isSelected={selectedPhrases.has(phrase.id)}
                          onToggleSelection={handlePhraseToggle}
                          showSelection={isExportMode}
                          isFavorite={isFavorite(phrase.id)}
                          onToggleFavorite={handleToggleFavorite}
                          showProgress={isAuthenticated}
                          progressPercentage={progressData?.progressPercentage || 0}
                          learningState={progressData?.state || "New"}
                          isLearned={progressData?.isLearned || false}
                          viewMode={viewMode}
                          actions={
                            suggestions.available && (
                              <SuggestTranslationButton
                                phrase={phrase.phrase}
                                sent={!!suggestions.suggestionFor(phrase.id)}
                                onClick={(opener) => openSuggestion(phrase, opener)}
                              />
                            )
                          }
                        />
                      </motion.div>
                    );
                  })}
                </motion.div>
              </AnimatePresence>
            ) : (
              <div className="py-8 text-center" style={{ color: "var(--muted)" }}>
                {filterOption === "favorites" && selectedLevels.size === 0
                  ? t.episode.noFavorites
                  : t.episode.noMatches}
              </div>
            )}
          </>
        ) : (
          <div
            className="rounded-2xl p-12 text-center"
            style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
          >
            <FileText className="mx-auto mb-4 h-16 w-16" style={{ color: "var(--faint)" }} />
            <h3 className="mb-2 text-xl font-bold">{t.episode.emptyTitle}</h3>
            <p style={{ color: "var(--muted)" }}>{t.episode.emptyBody}</p>
          </div>
        )}
      </section>

      <SuggestTranslationModal
        phrase={suggestingFor}
        sent={suggestingFor ? suggestions.suggestionFor(suggestingFor.id) : undefined}
        onSubmit={suggestions.submit}
        onClose={() => setSuggestingFor(null)}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          suggestOpenerRef.current?.focus();
        }}
      />

      <SpacedRepetitionGame
        episodeId={episode.id}
        episodeTitle={episodeTitle}
        language={contentLang}
        open={showStudyGame}
        onClose={() => setShowStudyGame(false)}
        onStudied={recordStudy}
      />

      {essentials.length > 0 && (
        <EssentialsSession
          open={showEssentials}
          onClose={() => setShowEssentials(false)}
          essentials={essentials}
          episodeTitle={episodeTitle}
          language={contentLang}
          knownIds={knownIds}
          onReview={recordReview}
        />
      )}
    </div>
  );
}
