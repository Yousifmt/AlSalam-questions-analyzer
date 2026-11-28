// src/app/page.tsx
"use client";

import * as React from "react";
import { type Question } from "@/types";
import Header from "@/components/qbank/header";
import QuestionList from "@/components/qbank/question-list";
import { ExplanationPanel } from "@/components/qbank/explanation-panel";
import { db } from "@/lib/firebase";
import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { Skeleton } from "@/components/ui/skeleton";
import FilterSheet, {
  type FilterState,
  type QuestionSection,
  type SortType,
} from "@/components/qbank/filter-sheet";
import { LockProvider } from "@/context/lock-context";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronUp, SlidersHorizontal } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { BackToTopButton } from "@/components/qbank/back-to-top";
import { ExamOptionsDialog } from "@/components/qbank/exam-options-dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { ExamBar } from "@/components/qbank/exam-bar";
import { ExamNavigatorDialog } from "@/components/qbank/exam-navigator-dialog";
import { ExamResultsDialog } from "@/components/qbank/exam-results-dialog";
import {
  buildExamResult,
  isAnswered,
  pickExamQuestions,
  type ExamResult,
  type ExamSettings,
} from "@/components/qbank/exam-config";
import Footer from "@/components/qbank/footer";

import {
  getSimilarOptionsMeta,
  extractOptions,
  diceSimilarity,
  normalizeText,
} from "@/components/qbank/similar-options";

import ActiveFilters from "@/components/qbank/active-filters";
import { MAIN_QUESTIONS_LIMIT, RECENT_DAYS, getQuizSlice } from "@/components/qbank/filter-config";

export type ExamMode = "during" | "after";
export type { SortType };

const initialFilters: FilterState = {
  chapter: [],
  questionType: [],
  showSavedOnly: false,
  quiz: "all",
  recentOnly: false,
  groupSimilarOptions: false,
};

const getCreatedAtDate = (val: any): Date | null => {
  if (!val) return null;
  if (typeof val?.toDate === "function") {
    try {
      return val.toDate();
    } catch {
      /* noop */
    }
  }
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
};

const getChapterNumber = (chapterString: string) => {
  const match = chapterString?.match?.(/Chapter (\d+)/);
  return match ? parseInt(match[1], 10) : Infinity;
};

// Questions without a slideOrder keep their previous relative order (sort is stable).
const getSlideOrder = (q: Question) => (typeof q.slideOrder === "number" ? q.slideOrder : 1e9);

// chapter first, then the position of the matching slide inside that chapter
const compareByChapterThenSlide = (a: Question, b: Question, chapterDir: 1 | -1 = 1) => {
  const ca = getChapterNumber(a.chapter);
  const cb = getChapterNumber(b.chapter);
  if (ca !== cb) return chapterDir * (ca < cb ? -1 : 1);
  return getSlideOrder(a) - getSlideOrder(b);
};

export default function Home() {
  const [questions, setQuestions] = React.useState<Question[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [filteredQuestions, setFilteredQuestions] = React.useState<Question[]>([]);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [filters, setFilters] = React.useState(initialFilters);
  const [sort, setSort] = React.useState<SortType>("chapter_asc");
  const [section, setSection] = React.useState<QuestionSection>("current");
  const [showAllAnswers, setShowAllAnswers] = React.useState(false);
  const [userAnswers, setUserAnswers] = React.useState<Record<string, string | string[]>>({});

  const [isExplanationPanelOpen, setIsExplanationPanelOpen] = React.useState(false);
  const [selectedQuestionForExplanation, setSelectedQuestionForExplanation] =
    React.useState<Question | null>(null);
  const [isFilterSheetOpen, setIsFilterSheetOpen] = React.useState(false);
  const [isHeaderVisible, setIsHeaderVisible] = React.useState(true);

  const [isExamMode, setIsExamMode] = React.useState(false);
  const [isExamOptionsDialogOpen, setIsExamOptionsDialogOpen] = React.useState(false);
  const [examAnswerMode, setExamAnswerMode] = React.useState<ExamMode>("during");
  const [isExamFinished, setIsExamFinished] = React.useState(false);
  const [examSettings, setExamSettings] = React.useState<ExamSettings | null>(null);
  const [examStartedAt, setExamStartedAt] = React.useState(0);
  const [examResult, setExamResult] = React.useState<ExamResult | null>(null);
  const [flaggedIds, setFlaggedIds] = React.useState<string[]>([]);
  const [reviewMistakesOnly, setReviewMistakesOnly] = React.useState(false);
  const [isResultsDialogOpen, setIsResultsDialogOpen] = React.useState(false);
  const [isNavigatorOpen, setIsNavigatorOpen] = React.useState(false);
  const [isSubmitConfirmOpen, setIsSubmitConfirmOpen] = React.useState(false);
  const [isExitConfirmOpen, setIsExitConfirmOpen] = React.useState(false);

  const isMobile = useIsMobile();
  const [showBackToTop, setShowBackToTop] = React.useState(false);
  const pageRef = React.useRef<HTMLDivElement>(null);

  const [savedQuestionIds, setSavedQuestionIds] = React.useState<string[]>([]);

  const fetchQuestions = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const questionsCollection = collection(db, "questions");
      const q = query(questionsCollection, orderBy("createdAt", "desc"));
      const querySnapshot = await getDocs(q);
      const questionsData = querySnapshot.docs.map(
        (doc) => ({ id: doc.id, ...doc.data() } as Question)
      );
      setQuestions(questionsData);
    } catch (error) {
      console.error("Error fetching questions: ", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchQuestions();
  }, [fetchQuestions]);

  // Split by date added: newest MAIN_QUESTIONS_LIMIT -> main view, the rest -> old questions.
  const { currentPool, oldPool } = React.useMemo(() => {
    const byNewest = [...questions].sort((a, b) => {
      const ta = getCreatedAtDate((a as any).createdAt)?.getTime() ?? 0;
      const tb = getCreatedAtDate((b as any).createdAt)?.getTime() ?? 0;
      if (tb !== ta) return tb - ta;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; // stable tie-break (batch-saved questions share a timestamp)
    });
    return {
      currentPool: byNewest.slice(0, MAIN_QUESTIONS_LIMIT),
      oldPool: byNewest.slice(MAIN_QUESTIONS_LIMIT),
    };
  }, [questions]);

  const activePool = section === "current" ? currentPool : oldPool;

  const allChapters = React.useMemo(() => {
    const chapters = new Set<string>();
    activePool.forEach((q) => q.chapter && chapters.add(q.chapter));
    return Array.from(chapters).sort((a, b) => getChapterNumber(a) - getChapterNumber(b));
  }, [activePool]);

  // number of questions per chapter in the pool being viewed (shown next to each chapter in the filter)
  const chapterCounts = React.useMemo(() => {
    const counts: Record<string, number> = {};
    activePool.forEach((q) => {
      if (q.chapter) counts[q.chapter] = (counts[q.chapter] ?? 0) + 1;
    });
    return counts;
  }, [activePool]);

  // how many filter groups are active (badge on the Filters button / Reset enabled)
  const activeFilterCount =
    (section === "old" ? 1 : 0) +
    (filters.quiz !== "all" ? 1 : 0) +
    (filters.chapter.length > 0 ? 1 : 0) +
    (filters.questionType.length > 0 ? 1 : 0) +
    (filters.recentOnly ? 1 : 0) +
    (filters.showSavedOnly ? 1 : 0) +
    (filters.groupSimilarOptions ? 1 : 0) +
    (sort !== "chapter_asc" ? 1 : 0);

  // meta: similar options inside same question
  const similarMetaById = React.useMemo(() => {
    const map = new Map<string, ReturnType<typeof getSimilarOptionsMeta>>();
    for (const q of questions) map.set(q.id, getSimilarOptionsMeta(q));
    return map;
  }, [questions]);

  // options only (normalized) for question-to-question similarity
  const optionsById = React.useMemo(() => {
    const map = new Map<string, string[]>();
    for (const q of questions) {
      const opts = extractOptions(q).map((s) => normalizeText(s)).filter(Boolean);
      map.set(q.id, opts);
    }
    return map;
  }, [questions]);

  const questionSimilarity = React.useCallback(
    (a: Question, b: Question) => {
      const A = optionsById.get(a.id) ?? [];
      const B = optionsById.get(b.id) ?? [];
      if (A.length === 0 || B.length === 0) return 0;

      const bestAvg = (X: string[], Y: string[]) => {
        let sum = 0;
        for (const x of X) {
          let best = 0;
          for (const y of Y) {
            const s = diceSimilarity(x, y);
            if (s > best) best = s;
          }
          sum += best;
        }
        return sum / X.length;
      };

      const s1 = bestAvg(A, B);
      const s2 = bestAvg(B, A);
      return (s1 + s2) / 2;
    },
    [optionsById]
  );

  const randomSeed = React.useMemo(
    () =>
      [
        filters.quiz,
        searchQuery,
        filters.chapter.join(","),
        filters.questionType.join(","),
        String(filters.recentOnly),
        String(filters.showSavedOnly),
        String(filters.groupSimilarOptions),
        sort,
      ].join("|"),
    [
      filters.quiz,
      searchQuery,
      filters.chapter,
      filters.questionType,
      filters.recentOnly,
      filters.showSavedOnly,
      filters.groupSimilarOptions,
      sort,
    ]
  );

  const seededShuffle = React.useCallback((arr: Question[], seed: string) => {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const rnd = () => {
      h += 0x6d2b79f5;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, []);

  const sortWithin = React.useCallback(
    (arr: Question[]) => {
      if (sort === "random") return seededShuffle(arr, randomSeed);
      if (sort === "chapter_desc") {
        return [...arr].sort((a, b) => compareByChapterThenSlide(a, b, -1));
      }
      return arr;
    },
    [sort, seededShuffle, randomSeed]
  );

  // nearest-neighbor order for similar bucket (options-only)
  const orderSimilarQuestions = React.useCallback(
    (arr: Question[]) => {
      if (arr.length <= 2) return arr;

      const byId = new Map(arr.map((q) => [q.id, q]));
      const remaining = new Set(arr.map((q) => q.id));
      const out: Question[] = [];

      const pickBestStart = () => {
        let bestId: string | null = null;
        let bestScore = -1;
        for (const id of remaining) {
          const s = similarMetaById.get(id)?.maxSimilarity ?? 0;
          if (s > bestScore) {
            bestScore = s;
            bestId = id;
          }
        }
        return bestId ? byId.get(bestId)! : byId.get([...remaining][0])!;
      };

      while (remaining.size) {
        let current = pickBestStart();
        out.push(current);
        remaining.delete(current.id);

        while (remaining.size) {
          let bestNext: Question | null = null;
          let bestSim = -1;

          for (const id of remaining) {
            const cand = byId.get(id)!;
            const sim = questionSimilarity(current, cand);
            if (sim > bestSim) {
              bestSim = sim;
              bestNext = cand;
            }
          }

          if (!bestNext) break;
          out.push(bestNext);
          remaining.delete(bestNext.id);
          current = bestNext;
        }
      }

      if (sort === "random") return seededShuffle(out, randomSeed);
      return out;
    },
    [questionSimilarity, similarMetaById, sort, seededShuffle, randomSeed]
  );

  React.useEffect(() => {
    if (isExamMode) return;

    const chapterSorted = [...activePool].sort((a, b) => compareByChapterThenSlide(a, b));

    let temp = chapterSorted;

    // quiz slicing (main view only): the main pool is split, in order, into equal quizzes
    if (section === "current" && filters.quiz !== "all") {
      const slice = getQuizSlice(filters.quiz, chapterSorted.length);
      if (slice) temp = chapterSorted.slice(slice[0], slice[1]);
    }

    if (filters.recentOnly) {
      const cutoff = new Date(Date.now() - RECENT_DAYS * 24 * 60 * 60 * 1000);
      temp = temp.filter((q) => {
        const d = getCreatedAtDate((q as any).createdAt);
        return d ? d >= cutoff : false;
      });
    }

    if (searchQuery) {
      const sq = searchQuery.toLowerCase();
      temp = temp.filter((q) => q.questionText?.toLowerCase().includes(sq));
    }

    if (filters.showSavedOnly) {
      temp = temp.filter((q) => savedQuestionIds.includes(q.id));
    }

    if (filters.chapter.length > 0) {
      temp = temp.filter((q) => filters.chapter.includes(q.chapter));
    }

    if (filters.questionType.length > 0) {
      temp = temp.filter((q) => filters.questionType.includes(q.questionType));
    }

    // ✅ grouping toggle
    if (filters.groupSimilarOptions) {
      const isSimilar = (q: Question) => !!similarMetaById.get(q.id)?.hasSimilar;

      const similarBucket = temp.filter(isSimilar);
      const otherBucket = temp.filter((q) => !isSimilar(q));

      const orderedSimilar = orderSimilarQuestions(similarBucket);
      const orderedOther = sortWithin(otherBucket);

      setFilteredQuestions([...orderedSimilar, ...orderedOther]);
      setUserAnswers({});
      return;
    }

    setFilteredQuestions(sortWithin(temp));
    setUserAnswers({});
  }, [
    isExamMode,
    activePool,
    section,
    filters,
    searchQuery,
    savedQuestionIds,
    similarMetaById,
    orderSimilarQuestions,
    sortWithin,
  ]);

  React.useEffect(() => {
    const onWinScroll = () => setShowBackToTop(window.scrollY > 200);
    window.addEventListener("scroll", onWinScroll, { passive: true });
    return () => window.removeEventListener("scroll", onWinScroll);
  }, []);

  const handleExplainClick = (question: Question) => {
    setSelectedQuestionForExplanation(question);
    setIsExplanationPanelOpen(true);
  };

  const startExam = (settings: ExamSettings) => {
    // The exam draws from the main questions (and from the old ones if the user asked for it).
    const examQuestions = pickExamQuestions(currentPool, oldPool, settings);
    if (examQuestions.length === 0) return;
    setFilteredQuestions(examQuestions);

    setSection("current");
    setIsExamMode(true);
    setExamAnswerMode(settings.feedback);
    setExamSettings(settings);
    setExamStartedAt(Date.now());
    setExamResult(null);
    setFlaggedIds([]);
    setReviewMistakesOnly(false);
    setIsExamFinished(false);
    setUserAnswers({});
    setShowAllAnswers(false);

    setSearchQuery("");
    setFilters({ ...initialFilters });
    setSort("chapter_asc");
    setIsExamOptionsDialogOpen(false);
    window.scrollTo({ top: 0 });
  };

  const handleAnswerChange = (questionId: string, answer: string | string[]) => {
    setUserAnswers((prev) => ({ ...prev, [questionId]: answer }));
  };

  const toggleFlag = (questionId: string) => {
    setFlaggedIds((prev) =>
      prev.includes(questionId) ? prev.filter((id) => id !== questionId) : [...prev, questionId]
    );
  };

  const answeredCount = React.useMemo(
    () => (isExamMode ? filteredQuestions.filter((q) => isAnswered(userAnswers[q.id])).length : 0),
    [isExamMode, filteredQuestions, userAnswers]
  );

  const submitExam = (timedOut = false) => {
    const limitSec = (examSettings?.timeLimitMin ?? 0) * 60;
    const spent = Math.round((Date.now() - examStartedAt) / 1000);
    const result = buildExamResult(
      filteredQuestions,
      userAnswers,
      limitSec > 0 ? Math.min(spent, limitSec) : spent,
      limitSec,
      timedOut
    );
    setExamResult(result);
    setIsExamFinished(true);
    setShowAllAnswers(true);
    setReviewMistakesOnly(false);
    setIsSubmitConfirmOpen(false);
    setIsNavigatorOpen(false);
    setIsResultsDialogOpen(true);
    window.scrollTo({ top: 0 });
  };

  const resetView = () => {
    setIsExamMode(false);
    setIsExamFinished(false);
    setUserAnswers({});
    setExamResult(null);
    setExamSettings(null);
    setFlaggedIds([]);
    setReviewMistakesOnly(false);
    setShowAllAnswers(false);
    setIsResultsDialogOpen(false);
    setIsNavigatorOpen(false);
    setIsSubmitConfirmOpen(false);
    setIsExitConfirmOpen(false);
    window.scrollTo({ top: 0 });
  };

  // leaving a running exam: ask first if there is progress to lose
  const requestExitExam = () => {
    if (isExamMode && !isExamFinished && answeredCount > 0) setIsExitConfirmOpen(true);
    else resetView();
  };

  const jumpToQuestion = (id: string) => {
    const go = () =>
      document.getElementById(`exam-q-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (reviewMistakesOnly && examResult?.status[id] === "correct") {
      setReviewMistakesOnly(false);
      window.setTimeout(go, 250);
    } else {
      go();
    }
  };

  const jumpToFirstUnanswered = () => {
    const first = filteredQuestions.find((q) => !isAnswered(userAnswers[q.id]));
    setIsSubmitConfirmOpen(false);
    if (first) window.setTimeout(() => jumpToQuestion(first.id), 200);
  };

  // browsers: warn before closing/refreshing a running exam
  React.useEffect(() => {
    if (!isExamMode || isExamFinished) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isExamMode, isExamFinished]);

  // in review, "Mistakes only" shows just the questions that were wrong or skipped (original numbers kept)
  const displayedQuestions = React.useMemo(() => {
    if (!(isExamMode && isExamFinished && reviewMistakesOnly && examResult)) return filteredQuestions;
    return filteredQuestions.filter((q) => examResult.status[q.id] !== "correct");
  }, [isExamMode, isExamFinished, reviewMistakesOnly, examResult, filteredQuestions]);

  const examQuestionNumbers = React.useMemo(() => {
    if (!(isExamMode && isExamFinished && reviewMistakesOnly)) return undefined;
    const map: Record<string, number> = {};
    filteredQuestions.forEach((q, i) => (map[q.id] = i + 1));
    return map;
  }, [isExamMode, isExamFinished, reviewMistakesOnly, filteredQuestions]);

  const handleQuestionsAdded = (newQuestions: Question[]) => {
    setQuestions((prev) => {
      const combined = [...prev];
      newQuestions.forEach((newQ) => {
        const idx = combined.findIndex((q) => q.id === newQ.id);
        if (idx !== -1) combined[idx] = newQ;
        else combined.push(newQ);
      });

      combined.sort(
        (a: any, b: any) =>
          (getCreatedAtDate(b?.createdAt)?.getTime() ?? 0) -
          (getCreatedAtDate(a?.createdAt)?.getTime() ?? 0)
      );
      return combined;
    });
  };

  const handleQuestionDeleted = (questionId: string) => {
    setQuestions((prev) => prev.filter((q) => q.id !== questionId));
  };

  const handleQuestionUpdated = (updatedQuestion: Question) => {
    setQuestions((prev) => prev.map((q) => (q.id === updatedQuestion.id ? updatedQuestion : q)));
  };

  const toggleSaveQuestion = (questionId: string) => {
    setSavedQuestionIds((prev) =>
      prev.includes(questionId) ? prev.filter((id) => id !== questionId) : [...prev, questionId]
    );
  };

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  // After the filter panel closes with different settings, jump back to the top of the new results.
  const filterSnapshot = JSON.stringify([filters, sort, section]);
  const filterSnapshotAtOpen = React.useRef("");
  const handleFilterSheetOpenChange = (open: boolean) => {
    if (open) {
      filterSnapshotAtOpen.current = filterSnapshot;
    } else if (filterSnapshotAtOpen.current !== filterSnapshot) {
      window.scrollTo({ top: 0 });
    }
    setIsFilterSheetOpen(open);
  };

  const handleSectionChange = (value: string) => {
    if (value !== "current" && value !== "old") return;
    setSection(value);
    // chapter/quiz selections belong to the previous section's pool
    setFilters((f) => ({ ...f, chapter: [], quiz: "all" }));
    scrollToTop();
  };

  const clearAllFilters = () => {
    setFilters({ ...initialFilters });
    setSort("chapter_asc");
    setSection("current");
  };

  return (
    <LockProvider>
      <div className="flex min-h-screen w-full max-w-full overflow-x-hidden bg-background text-foreground" ref={pageRef}>
        <FilterSheet
          isOpen={isFilterSheetOpen}
          setIsOpen={handleFilterSheetOpenChange}
          filters={filters}
          setFilters={setFilters}
          chapters={allChapters}
          chapterCounts={chapterCounts}
          resultCount={filteredQuestions.length}
          activeCount={activeFilterCount}
          sort={sort}
          setSort={setSort}
          disabled={isExamMode}
          hideQuiz={section === "old"}
          section={section}
          onSectionChange={handleSectionChange}
          currentCount={currentPool.length}
          oldCount={oldPool.length}
          onClearAll={clearAllFilters}
        />

        <div className="flex-1 flex flex-col w-full max-w-full overflow-x-hidden">
          {isExamMode ? (
            examResult && isExamFinished ? (
              <ExamBar
                phase="review"
                result={examResult}
                mistakesOnly={reviewMistakesOnly}
                onToggleMistakes={() => {
                  setReviewMistakesOnly((v) => !v);
                  window.scrollTo({ top: 0 });
                }}
                onOpenResults={() => setIsResultsDialogOpen(true)}
                onOpenNavigator={() => setIsNavigatorOpen(true)}
                onExit={resetView}
              />
            ) : (
              <ExamBar
                phase="running"
                total={filteredQuestions.length}
                answered={answeredCount}
                flagged={flaggedIds.length}
                startedAt={examStartedAt}
                timeLimitSec={(examSettings?.timeLimitMin ?? 0) * 60}
                onTimeUp={() => submitExam(true)}
                onOpenNavigator={() => setIsNavigatorOpen(true)}
                onSubmit={() => setIsSubmitConfirmOpen(true)}
              />
            )
          ) : (
          <div className="sticky top-0 z-30 w-full">
            <div
              className={cn(
                "transition-all duration-300 ease-in-out relative w-full",
                isMobile && !isHeaderVisible ? "h-0 overflow-hidden" : "h-auto"
              )}
            >
              <Header
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                onQuestionsAdded={handleQuestionsAdded}
                onFilterClick={() => handleFilterSheetOpenChange(true)}
                questionCount={filteredQuestions.length}
                showAllAnswers={showAllAnswers}
                setShowAllAnswers={setShowAllAnswers}
                isExamMode={isExamMode}
                onGenerateExam={() => setIsExamOptionsDialogOpen(true)}
                onResetView={resetView}
                filteredQuestions={filteredQuestions}
                isOldSection={section === "old"}
                activeFilterCount={activeFilterCount}
              />
              {isMobile && (
                <Button
                  variant="outline"
                  size="icon"
                  className={cn("absolute right-4 -bottom-4 z-20 rounded-full h-10 w-10 border-2 border-background")}
                  onClick={() => setIsHeaderVisible((prev) => !prev)}
                >
                  <ChevronUp className="h-4 w-4" />
                  <span className="sr-only">Toggle Header</span>
                </Button>
              )}
            </div>

            {isMobile && !isHeaderVisible && (
              <Button
                variant="outline"
                size="icon"
                className={cn("absolute right-4 top-2 z-20 rounded-full h-8 w-8 border-2 border-background")}
                onClick={() => setIsHeaderVisible((prev) => !prev)}
              >
                <ChevronDown className="h-4 w-4" />
                <span className="sr-only">Toggle Header</span>
              </Button>
            )}
          </div>
          )}

          <main className="flex-1 w-full max-w-full overflow-x-hidden">
            {!isLoading && !isExamMode && activeFilterCount > 0 && (
              <ActiveFilters
                className="mx-auto max-w-full px-4 pt-4 lg:max-w-screen-lg"
                filters={filters}
                setFilters={setFilters}
                sort={sort}
                setSort={setSort}
                section={section}
                onSectionChange={handleSectionChange}
                onClearAll={clearAllFilters}
                resultCount={filteredQuestions.length}
              />
            )}
            {isLoading ? (
              <div className="p-4 space-y-4 max-w-full lg:max-w-screen-lg mx-auto">
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
              </div>
            ) : (
              <QuestionList
                questions={displayedQuestions}
                allQuestions={questions}
                onExplainClick={handleExplainClick}
                onDelete={handleQuestionDeleted}
                onUpdate={handleQuestionUpdated}
                showAllAnswers={showAllAnswers}
                isExamMode={isExamMode}
                savedQuestionIds={savedQuestionIds}
                onToggleSave={toggleSaveQuestion}
                onAnswerChange={handleAnswerChange}
                examAnswerMode={examAnswerMode}
                isExamFinished={isExamFinished}
                userAnswers={userAnswers}
                onSubmitExam={() => setIsSubmitConfirmOpen(true)}
                flaggedIds={flaggedIds}
                onToggleFlag={toggleFlag}
                examStatusById={isExamFinished ? examResult?.status : undefined}
                questionNumbers={examQuestionNumbers}
              />
            )}
          </main>

          <Footer />
        </div>

        {selectedQuestionForExplanation && (
          <ExplanationPanel
            isOpen={isExplanationPanelOpen}
            setIsOpen={setIsExplanationPanelOpen}
            question={selectedQuestionForExplanation}
          />
        )}

        {showBackToTop && <BackToTopButton onClick={scrollToTop} />}

        {/* Phones: the header scrolls away while studying, so keep Filters one tap away */}
        {isMobile && showBackToTop && !isExamMode && !isFilterSheetOpen && (
          <Button
            onClick={() => handleFilterSheetOpenChange(true)}
            className="fixed bottom-6 left-4 z-40 h-12 gap-2 rounded-full px-5 shadow-lg"
            aria-label={`Open filters${activeFilterCount ? `, ${activeFilterCount} active` : ""}`}
          >
            <SlidersHorizontal className="h-5 w-5" />
            Filters
            {activeFilterCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-foreground px-1.5 text-xs font-bold leading-none text-primary">
                {activeFilterCount}
              </span>
            )}
          </Button>
        )}

        <ExamOptionsDialog
          isOpen={isExamOptionsDialogOpen}
          setIsOpen={setIsExamOptionsDialogOpen}
          currentPool={currentPool}
          oldPool={oldPool}
          onStartExam={startExam}
        />

        <ExamResultsDialog
          isOpen={isResultsDialogOpen}
          setIsOpen={setIsResultsDialogOpen}
          result={examResult}
          onReviewAll={() => {
            setIsResultsDialogOpen(false);
            setReviewMistakesOnly(false);
            window.scrollTo({ top: 0 });
          }}
          onReviewMistakes={() => {
            setIsResultsDialogOpen(false);
            setReviewMistakesOnly(true);
            window.scrollTo({ top: 0 });
          }}
          onNewExam={() => {
            resetView();
            setIsExamOptionsDialogOpen(true);
          }}
          onExit={resetView}
        />

        <ExamNavigatorDialog
          isOpen={isNavigatorOpen}
          setIsOpen={setIsNavigatorOpen}
          questions={filteredQuestions}
          answers={userAnswers}
          flaggedIds={flaggedIds}
          status={isExamFinished ? examResult?.status : undefined}
          onJump={jumpToQuestion}
          onExit={isExamFinished ? undefined : requestExitExam}
        />

        {/* confirm before submitting: shows what is still unanswered */}
        <AlertDialog open={isSubmitConfirmOpen} onOpenChange={setIsSubmitConfirmOpen}>
          <AlertDialogContent className="w-[calc(100%-1.5rem)] max-w-md">
            <AlertDialogHeader className="text-left">
              <AlertDialogTitle>Submit your exam?</AlertDialogTitle>
              <AlertDialogDescription className="space-y-2 text-foreground/80">
                <span className="block">
                  You answered <strong>{answeredCount}</strong> of <strong>{filteredQuestions.length}</strong> questions.
                </span>
                {filteredQuestions.length - answeredCount > 0 && (
                  <span className="block text-amber-400">
                    {filteredQuestions.length - answeredCount} unanswered{" "}
                    {filteredQuestions.length - answeredCount === 1 ? "question counts" : "questions count"} as wrong.
                  </span>
                )}
                {flaggedIds.length > 0 && <span className="block">{flaggedIds.length} flagged for review.</span>}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
              <AlertDialogAction className="h-11 w-full" onClick={() => submitExam(false)}>
                Submit now
              </AlertDialogAction>
              {filteredQuestions.length - answeredCount > 0 && (
                <Button variant="outline" className="h-11 w-full border-foreground/30" onClick={jumpToFirstUnanswered}>
                  Go to first unanswered
                </Button>
              )}
              <AlertDialogCancel className="mt-0 h-11 w-full">Keep working</AlertDialogCancel>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={isExitConfirmOpen} onOpenChange={setIsExitConfirmOpen}>
          <AlertDialogContent className="w-[calc(100%-1.5rem)] max-w-md">
            <AlertDialogHeader className="text-left">
              <AlertDialogTitle>Exit the exam?</AlertDialogTitle>
              <AlertDialogDescription className="text-foreground/80">
                Your answers will be lost and no score will be recorded.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
              <AlertDialogCancel className="mt-0 h-11 w-full">Keep working</AlertDialogCancel>
              <Button variant="destructive" className="h-11 w-full" onClick={resetView}>
                Exit without submitting
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </LockProvider>
  );
}
