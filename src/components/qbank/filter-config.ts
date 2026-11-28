// src/components/qbank/filter-config.ts
// Single source of truth for the numbers used by the filters (page + filter UI).

/** The newest N questions live in the main view; everything older goes to "Old Questions". */
export const MAIN_QUESTIONS_LIMIT = 720;

/** The main view is split, in order, into equal quizzes. */
export const QUIZ_COUNT = 6;
export const QUIZ_SIZE = MAIN_QUESTIONS_LIMIT / QUIZ_COUNT; // 120

/** "Last added" = questions added within the last month. */
export const RECENT_DAYS = 30;

export const QUIZ_IDS = Array.from({ length: QUIZ_COUNT }, (_, i) => `quiz${i + 1}`);

/** Zero-based slice [start, end) of the chapter-ordered main pool for a quiz id, or null for "all". */
export function getQuizSlice(quizId: string, poolSize: number): [number, number] | null {
  const n = parseInt(quizId.replace("quiz", ""), 10);
  if (!Number.isFinite(n) || n < 1 || n > QUIZ_COUNT) return null;
  const start = (n - 1) * QUIZ_SIZE;
  // the last quiz also takes any remainder if the pool is not exactly MAIN_QUESTIONS_LIMIT
  const end = n === QUIZ_COUNT ? poolSize : n * QUIZ_SIZE;
  return [start, end];
}

export const quizOptions = QUIZ_IDS.map((id, i) => ({
  id,
  label: `Quiz ${i + 1}`,
  range: `${i * QUIZ_SIZE + 1}–${(i + 1) * QUIZ_SIZE}`,
}));

export const questionTypeOptions = [
  { id: "mcq", label: "Multiple choice" },
  { id: "checkbox", label: "Checkboxes" },
] as const;

/** "Chapter 5: Maintain Enterprise Campus Network Architecture" -> { num: "5", title: "Maintain ..." } */
export function parseChapter(chapter: string): { num: string; title: string } {
  const m = chapter.match(/^Chapter\s+(\d+)\s*:\s*(.*)$/i);
  return m ? { num: m[1], title: m[2] } : { num: "", title: chapter };
}
