// src/components/qbank/exam-config.ts
// Settings, question picking and grading logic for the practice exam.
import type { Question } from "@/types";

/** "during" = practice mode (feedback after each question), "after" = real-exam mode (answers at the end). */
export type ExamFeedback = "during" | "after";

export type ExamSettings = {
  /** how many questions to draw */
  count: number;
  /** chapters to draw from; empty = all chapters */
  chapters: string[];
  /** also draw from "Old Questions" */
  includeOld: boolean;
  /** time limit in minutes; 0 = no limit */
  timeLimitMin: number;
  feedback: ExamFeedback;
  /** shuffle the order of the answer choices of every question */
  shuffleOptions: boolean;
};

export const EXAM_COUNT_OPTIONS = [30, 60, 90] as const;
export const EXAM_TIME_OPTIONS = [
  { min: 0, label: "No limit" },
  { min: 30, label: "30 min" },
  { min: 60, label: "60 min" },
  { min: 90, label: "90 min" },
] as const;

/** Score (in %) needed to pass a practice exam. */
export const PASS_PERCENT = 80;

export const DEFAULT_EXAM_SETTINGS: ExamSettings = {
  count: 90,
  chapters: [],
  includeOld: false,
  timeLimitMin: 90,
  feedback: "after",
  shuffleOptions: false,
};

const STORAGE_KEY = "alsalam_exam_settings_v1";

export function loadExamSettings(): ExamSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_EXAM_SETTINGS;
    const s = JSON.parse(raw);
    return {
      count: EXAM_COUNT_OPTIONS.includes(s.count) ? s.count : DEFAULT_EXAM_SETTINGS.count,
      chapters: Array.isArray(s.chapters) ? s.chapters.filter((c: unknown) => typeof c === "string") : [],
      includeOld: !!s.includeOld,
      timeLimitMin: EXAM_TIME_OPTIONS.some((t) => t.min === s.timeLimitMin)
        ? s.timeLimitMin
        : DEFAULT_EXAM_SETTINGS.timeLimitMin,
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

export function getExamPool(current: Question[], old: Question[], settings: Pick<ExamSettings, "chapters" | "includeOld">) {
  const base = (settings.includeOld ? [...current, ...old] : current).filter(isUsable);
  return settings.chapters.length > 0 ? base.filter((q) => settings.chapters.includes(q.chapter)) : base;
}

export function pickExamQuestions(current: Question[], old: Question[], settings: ExamSettings): Question[] {
  const picked = shuffle(getExamPool(current, old, settings)).slice(0, settings.count);
  // answers are matched by text, so shuffling the choices never breaks the correct answer
  return settings.shuffleOptions ? picked.map((q) => ({ ...q, options: shuffle(q.options ?? []) })) : picked;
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
