// src/components/qbank/exam-config.ts
// Settings, question picking and grading logic for the practice exam.
import type { Question } from "@/types";
import { QUIZ_IDS, compareByChapterThenSlide, getQuizSlice, quizOptions } from "./filter-config";

/** "during" = practice mode (feedback after each question), "after" = real-exam mode (answers at the end). */
export type ExamFeedback = "during" | "after";

/**
 * mock    - 90 random questions from all chapters, like the real exam
 * quiz    - one of the 6 quizzes (the same 120 questions the Quiz filter shows)
 * chapter - a test on one or more chapters
 */
export type ExamKind = "mock" | "quiz" | "chapter";

export type ExamSettings = {
  kind: ExamKind;
  /** quiz id ("quiz1".."quiz6"), used when kind === "quiz" */
  quizId: string;
  /** chapters to test, used when kind === "chapter" */
  chapters: string[];
  /** also draw from "Old Questions" (mock and chapter tests) */
  includeOld: boolean;
  /** mix the order of the questions (quiz and chapter tests; a mock is always random) */
  shuffleQuestions: boolean;
  /** time limit in minutes; 0 = no limit */
  timeLimitMin: number;
  feedback: ExamFeedback;
  /** shuffle the order of the answer choices of every question */
  shuffleOptions: boolean;
};

/** A mock exam always has exactly this many questions. */
export const MOCK_QUESTION_COUNT = 90;

export const EXAM_TIME_OPTIONS = [
  { min: 0, label: "No limit" },
  { min: 30, label: "30 min" },
  { min: 60, label: "60 min" },
  { min: 90, label: "90 min" },
  { min: 120, label: "120 min" },
] as const;

/** Suggested time limit when the user switches to a kind of exam. */
export const DEFAULT_TIME_FOR_KIND: Record<ExamKind, number> = { mock: 90, quiz: 0, chapter: 0 };

/** Score (in %) needed to pass a practice exam. */
export const PASS_PERCENT = 80;

export const DEFAULT_EXAM_SETTINGS: ExamSettings = {
  kind: "mock",
  quizId: "quiz1",
  chapters: [],
  includeOld: false,
  shuffleQuestions: true,
  timeLimitMin: DEFAULT_TIME_FOR_KIND.mock,
  feedback: "after",
  shuffleOptions: false,
};

const STORAGE_KEY = "alsalam_exam_settings_v2";

export function loadExamSettings(): ExamSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_EXAM_SETTINGS;
    const s = JSON.parse(raw);
    const kind: ExamKind = s.kind === "quiz" || s.kind === "chapter" ? s.kind : "mock";
    return {
      kind,
      quizId: QUIZ_IDS.includes(s.quizId) ? s.quizId : DEFAULT_EXAM_SETTINGS.quizId,
      chapters: Array.isArray(s.chapters) ? s.chapters.filter((c: unknown) => typeof c === "string") : [],
      includeOld: !!s.includeOld,
      shuffleQuestions: s.shuffleQuestions !== false,
      timeLimitMin: EXAM_TIME_OPTIONS.some((t) => t.min === s.timeLimitMin)
        ? s.timeLimitMin
        : DEFAULT_TIME_FOR_KIND[kind],
      feedback: s.feedback === "during" ? "during" : "after",
      shuffleOptions: !!s.shuffleOptions,
    };
  } catch {
    return DEFAULT_EXAM_SETTINGS;
  }
}

export function saveExamSettings(settings: ExamSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* storage unavailable (private mode) - ignore */
  }
}

/* ------------------------------ picking ------------------------------ */

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Questions an exam can actually use (they need answer choices). */
const isUsable = (q: Question) => Array.isArray(q.options) && q.options.length > 1 && !!q.correctAnswer;

/** The pool a kind of exam draws from (before picking). */
export function getExamPool(current: Question[], old: Question[], s: ExamSettings): Question[] {
  if (s.kind === "quiz") {
    // identical to the Quiz filter: the main pool in chapter/slide order, cut into equal quizzes
    const sorted = [...current].sort((a, b) => compareByChapterThenSlide(a, b));
    const slice = getQuizSlice(s.quizId, sorted.length);
    return (slice ? sorted.slice(slice[0], slice[1]) : []).filter(isUsable);
  }
  const base = (s.includeOld ? [...current, ...old] : current).filter(isUsable);
  if (s.kind === "chapter") {
    return s.chapters.length > 0 ? base.filter((q) => s.chapters.includes(q.chapter)) : [];
  }
  return base;
}

/** How many questions the exam will have. */
export function getExamQuestionCount(current: Question[], old: Question[], s: ExamSettings): number {
  const pool = getExamPool(current, old, s).length;
  return s.kind === "mock" ? Math.min(MOCK_QUESTION_COUNT, pool) : pool;
}

export function pickExamQuestions(current: Question[], old: Question[], s: ExamSettings): Question[] {
  const pool = getExamPool(current, old, s);
  let picked: Question[];
  if (s.kind === "mock") picked = shuffle(pool).slice(0, MOCK_QUESTION_COUNT);
  else if (s.shuffleQuestions) picked = shuffle(pool);
  else picked = [...pool].sort((a, b) => compareByChapterThenSlide(a, b));
  // answers are matched by text, so shuffling the choices never breaks the correct answer
  return s.shuffleOptions ? picked.map((q) => ({ ...q, options: shuffle(q.options ?? []) })) : picked;
}

/** Short name of an exam, e.g. "Mock exam", "Quiz 3", "Chapter 5 test". */
export function examLabel(s: ExamSettings | null): string {
  if (!s) return "Exam";
  if (s.kind === "mock") return "Mock exam";
  if (s.kind === "quiz") return quizOptions.find((q) => q.id === s.quizId)?.label ?? "Quiz";
  const nums = s.chapters
    .map((c) => c.match(/Chapter (\d+)/)?.[1])
    .filter(Boolean)
    .sort((a, b) => Number(a) - Number(b));
  return nums.length === 1 ? `Chapter ${nums[0]} test` : nums.length > 1 ? `Chapters ${nums.join(", ")} test` : "Chapter test";
}

/* ------------------------------ grading ------------------------------ */

export type AnswerStatus = "correct" | "wrong" | "unanswered";
export type UserAnswer = string | string[] | undefined | null;

const toArray = (v: UserAnswer | string | string[]): string[] =>
  v == null ? [] : Array.isArray(v) ? v.filter(Boolean) : v ? [v] : [];

export const isAnswered = (a: UserAnswer) => toArray(a).length > 0;

export function gradeQuestion(q: Question, answer: UserAnswer): AnswerStatus {
  const given = toArray(answer);
  if (given.length === 0) return "unanswered";
  const correct = toArray(q.correctAnswer);
  if (given.length !== correct.length) return "wrong";
  const set = new Set(correct);
  return given.every((a) => set.has(a)) ? "correct" : "wrong";
}

export type ChapterBreakdown = { chapter: string; total: number; correct: number; percent: number };

export type ExamResult = {
  total: number;
  correct: number;
  wrong: number;
  unanswered: number;
  percent: number;
  passed: boolean;
  timeSpentSec: number;
  timeLimitSec: number;
  timedOut: boolean;
  status: Record<string, AnswerStatus>;
  byChapter: ChapterBreakdown[];
};

export function buildExamResult(
  questions: Question[],
  answers: Record<string, string | string[]>,
  timeSpentSec: number,
  timeLimitSec: number,
  timedOut: boolean
): ExamResult {
  const status: Record<string, AnswerStatus> = {};
  const chapters = new Map<string, { total: number; correct: number }>();
  let correct = 0;
  let wrong = 0;
  let unanswered = 0;

  for (const q of questions) {
    const s = gradeQuestion(q, answers[q.id]);
    status[q.id] = s;
    if (s === "correct") correct++;
    else if (s === "wrong") wrong++;
    else unanswered++;
    const c = chapters.get(q.chapter) ?? { total: 0, correct: 0 };
    c.total++;
    if (s === "correct") c.correct++;
    chapters.set(q.chapter, c);
  }

  const total = questions.length;
  const percent = total ? Math.round((correct / total) * 100) : 0;
  const byChapter = [...chapters.entries()]
    .map(([chapter, c]) => ({ chapter, ...c, percent: Math.round((c.correct / c.total) * 100) }))
    // weakest chapters first: that is where to study next
    .sort((a, b) => a.percent - b.percent || b.total - a.total);

  return { total, correct, wrong, unanswered, percent, passed: percent >= PASS_PERCENT, timeSpentSec, timeLimitSec, timedOut, status, byChapter };
}

/* ------------------------------ formatting ------------------------------ */

export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return m > 0 ? `${m} min ${sec}s` : `${sec}s`;
}
