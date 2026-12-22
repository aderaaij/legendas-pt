import { useState, useEffect, useCallback } from "react";
import { studyService } from "@/lib/study-service";
import {
  CardStudy,
  StudyCard as StudyCardType,
  StudyRating,
  StudyDirection,
  StudySession,
} from "@/types/spaced-repetition";
import { useAuth } from "@/hooks/useAuth";

/** Why a session couldn't start; the component maps it to UI-language copy. */
type StudyLoadError = "noCards" | "loadFailed";

interface UseSpacedRepetitionGameProps {
  episodeId: string;
  studyDirection: StudyDirection;
  /** The modal stays mounted on the episode page, so cards load (and a study
   *  session row is created) only while it's open. */
  open: boolean;
  onClose: () => void;
  /** Called with each saved review, possibly after the modal has closed. */
  onStudied?: (study: CardStudy) => void;
}

export function useSpacedRepetitionGame({
  episodeId,
  studyDirection,
  open,
  onClose,
  onStudied,
}: UseSpacedRepetitionGameProps) {
  const { isAuthenticated, user } = useAuth();
  // The id, not the object: AuthContext hands out a new user object on every
  // auth event (e.g. token refresh), which would restart an open session.
  const userId = user?.id;
  const [cards, setCards] = useState<StudyCardType[]>([]);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<StudyLoadError | null>(null);
  const [session, setSession] = useState<StudySession | null>(null);
  const [sessionStats, setSessionStats] = useState(() => ({
    studied: 0,
    correct: 0,
    startTime: Date.now(),
  }));
  const [gameComplete, setGameComplete] = useState(false);
  // Captured when the session completes so `duration` can be derived from a
  // stable value instead of calling Date.now() during render.
  const [endTime, setEndTime] = useState<number | null>(null);

  // Load cards and create session. Starts from a clean slate, so reopening the
  // modal or switching direction never resumes a stale index or stats.
  const initializeGame = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      setCurrentCardIndex(0);
      setShowAnswer(false);
      setGameComplete(false);
      setEndTime(null);
      setSession(null);
      setSessionStats({ studied: 0, correct: 0, startTime: Date.now() });

      // Get due cards
      const dueCards = await studyService.getDueCards(episodeId, studyDirection, 20);

      if (dueCards.length === 0) {
        setError("noCards");
        return;
      }

      setCards(dueCards);

      // Create study session if user is authenticated
      if (isAuthenticated && userId) {
        const newSession = await studyService.createStudySession(episodeId);
        setSession(newSession);
        await studyService.updateStudySession(newSession.id, {
          total_cards: dueCards.length,
        });
      }
    } catch (err) {
      console.error("Error initializing game:", err);
      setError("loadFailed");
    } finally {
      setLoading(false);
    }
  }, [episodeId, studyDirection, isAuthenticated, userId]);

  useEffect(() => {
    if (!open) return;
    (async () => {
      await initializeGame();
    })();
  }, [open, initializeGame]);

  const handleFlip = useCallback(() => {
    setShowAnswer(!showAnswer);
  }, [showAnswer]);

  const handleResponse = useCallback(
    async (rating: StudyRating, responseTime: number) => {
      if (currentCardIndex >= cards.length) return;

      const currentCard = cards[currentCardIndex];

      try {
        // Process the response with spaced repetition algorithm
        if (isAuthenticated) {
          const saved = await studyService.processStudyResponse(
            currentCard.phrase.id,
            rating,
            studyDirection,
            responseTime
          );
          if (saved) onStudied?.(saved);
        }

        // Update session stats
        const newStats = {
          ...sessionStats,
          studied: sessionStats.studied + 1,
          correct: sessionStats.correct + (rating >= 3 ? 1 : 0),
        };
        setSessionStats(newStats);

        // Update session in database
        if (session) {
          await studyService.updateStudySession(session.id, {
            cards_studied: newStats.studied,
            cards_correct: newStats.correct,
            session_duration_seconds: Math.floor(
              (Date.now() - sessionStats.startTime) / 1000
            ),
          });
        }

        // Move to next card or complete session
        if (currentCardIndex < cards.length - 1) {
          setCurrentCardIndex(currentCardIndex + 1);
          setShowAnswer(false);
        } else {
          // Complete the session
          if (session) {
            await studyService.updateStudySession(session.id, {
              completed_at: new Date().toISOString(),
            });
          }
          setEndTime(Date.now());
          setGameComplete(true);
        }
      } catch (err) {
        console.error("Error processing response:", err);
        // Continue with the game even if there's an error
        if (currentCardIndex < cards.length - 1) {
          setCurrentCardIndex(currentCardIndex + 1);
          setShowAnswer(false);
        } else {
          setEndTime(Date.now());
          setGameComplete(true);
        }
      }
    },
    [cards, currentCardIndex, session, sessionStats, studyDirection, isAuthenticated, onStudied]
  );

  const handleRestart = useCallback(() => {
    initializeGame();
  }, [initializeGame]);

  // Keyboard shortcuts — only while open, so Space still scrolls the page.
  useEffect(() => {
    if (!open) return;
    const handleKeyPress = (event: KeyboardEvent) => {
      if (loading || gameComplete) return;

      switch (event.key) {
        case " ":
          event.preventDefault();
          handleFlip();
          break;
        case "1":
        case "2":
        case "3":
        case "4":
          if (showAnswer) {
            event.preventDefault();
            handleResponse(parseInt(event.key) as StudyRating, 0);
          }
          break;
        case "Escape":
          onClose();
          break;
      }
    };

    window.addEventListener("keydown", handleKeyPress);
    return () => window.removeEventListener("keydown", handleKeyPress);
  }, [open, loading, gameComplete, showAnswer, handleFlip, handleResponse, onClose]);

  // Derived values
  const currentCard = cards[currentCardIndex];
  const accuracy =
    sessionStats.studied > 0
      ? (sessionStats.correct / sessionStats.studied) * 100
      : 0;
  const duration = endTime
    ? Math.floor((endTime - sessionStats.startTime) / 1000)
    : 0;

  return {
    // State
    cards,
    currentCard,
    currentCardIndex,
    showAnswer,
    loading,
    error,
    gameComplete,
    sessionStats,
    isAuthenticated,
    
    // Actions
    handleFlip,
    handleResponse,
    handleRestart,
    initializeGame,
    
    // Computed values
    accuracy,
    duration,
  };
}