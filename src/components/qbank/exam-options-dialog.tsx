// src/components/qbank/exam-options-dialog.tsx
"use client";

import * as React from "react";
import {
  Archive,
  ClipboardCheck,
  Dices,
  GraduationCap,
  ListChecks,
  Play,
  Shuffle,
  Target,
  Timer,
  Trophy,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Question } from "@/types";
import { ChapterChecklist, Chip, Group, ToggleRow } from "./choice-controls";
import { quizOptions } from "./filter-config";
import {
  DEFAULT_EXAM_SETTINGS,
  DEFAULT_TIME_FOR_KIND,
  EXAM_TIME_OPTIONS,
  MOCK_QUESTION_COUNT,
  PASS_PERCENT,
  examLabel,
  getExamPool,
  getExamQuestionCount,
  loadExamSettings,
  saveExamSettings,
  type ExamFeedback,
  type ExamKind,
  type ExamSettings,
} from "./exam-config";

type ExamOptionsDialogProps = {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  /** questions of the main view and of "Old Questions" (the exam draws from them) */
  currentPool: Question[];
  oldPool: Question[];
  onStartExam: (settings: ExamSettings) => void;
};

const chapterNumber = (c: string) => {
  const m = c.match(/Chapter (\d+)/);
  return m ? parseInt(m[1], 10) : 999;
};

const kindOptions: { id: ExamKind; title: string; description: string; icon: React.ReactNode }[] = [
  {
    id: "mock",
    title: "Mock exam",
    description: `${MOCK_QUESTION_COUNT} random questions from all chapters, like the real exam.`,
    icon: <Trophy className="h-5 w-5" />,
  },
  {
    id: "quiz",
    title: "Quiz",
    description: "Pick one of the 6 quizzes. Each quiz has its own set of questions.",
    icon: <ListChecks className="h-5 w-5" />,
  },
  {
    id: "chapter",
    title: "Chapter test",
    description: "Test yourself on one or more chapters.",
    icon: <Target className="h-5 w-5" />,
  },
];

const feedbackOptions: { id: ExamFeedback; title: string; description: string; icon: React.ReactNode }[] = [
  {
    id: "after",
    title: "Exam mode",
    description: "Answers and score are revealed only when you submit. You can change answers until then.",
    icon: <GraduationCap className="h-5 w-5" />,
  },
  {
    id: "during",
    title: "Practice mode",
    description: "See whether each answer is right as soon as you choose it. Good for learning.",
    icon: <ClipboardCheck className="h-5 w-5" />,
  },
];

export function ExamOptionsDialog({ isOpen, setIsOpen, currentPool, oldPool, onStartExam }: ExamOptionsDialogProps) {
  const [settings, setSettings] = React.useState<ExamSettings>(DEFAULT_EXAM_SETTINGS);

  // load the last used settings every time the dialog opens
  React.useEffect(() => {
    if (isOpen) setSettings(loadExamSettings());
  }, [isOpen]);

  const update = (patch: Partial<ExamSettings>) => setSettings((s) => ({ ...s, ...patch }));
  const setKind = (kind: ExamKind) => update({ kind, timeLimitMin: DEFAULT_TIME_FOR_KIND[kind] });

  const allChapters = React.useMemo(() => {
    const set = new Set<string>();
    [...currentPool, ...oldPool].forEach((q) => q.chapter && set.add(q.chapter));
    return [...set].sort((a, b) => chapterNumber(a) - chapterNumber(b));
  }, [currentPool, oldPool]);

  // questions per chapter, given the "include old questions" choice
  const chapterCounts = React.useMemo(() => {
    const counts: Record<string, number> = {};
    getExamPool(currentPool, oldPool, {
      ...settings,
      kind: "mock",
    }).forEach((q) => {
      counts[q.chapter] = (counts[q.chapter] ?? 0) + 1;
    });
    return counts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPool, oldPool, settings.includeOld]);

  // questions in each quiz
  const quizCounts = React.useMemo(() => {
    const counts: Record<string, number> = {};
    quizOptions.forEach((q) => {
      counts[q.id] = getExamPool(currentPool, oldPool, { ...settings, kind: "quiz", quizId: q.id }).length;
    });
    return counts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPool, oldPool]);

  const questionCount = getExamQuestionCount(currentPool, oldPool, settings);
  const timeLabel = settings.timeLimitMin ? `${settings.timeLimitMin} min` : "No time limit";
  const modeLabel = settings.feedback === "after" ? "Exam mode" : "Practice mode";

  const toggleChapter = (chapter: string) =>
    update({
      chapters: settings.chapters.includes(chapter)
        ? settings.chapters.filter((c) => c !== chapter)
        : [...settings.chapters, chapter],
    });

  const handleStart = () => {
    saveExamSettings(settings);
    onStartExam(settings);
  };

  const showShuffleQuestions = settings.kind !== "mock";
  const showIncludeOld = settings.kind !== "quiz" && oldPool.length > 0;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="flex max-h-[92vh] w-[calc(100%-1.5rem)] max-w-lg flex-col gap-0 p-0">
        <DialogHeader className="space-y-1 border-b border-border p-5 pr-12 text-left">
          <DialogTitle className="flex items-center gap-2 font-headline text-2xl">
            <ClipboardCheck className="h-6 w-6 text-primary" />
            Practice Exam
          </DialogTitle>
          <DialogDescription className="text-foreground/65">
            Take a mock exam, solve a quiz, or test yourself on a chapter. Pass mark: {PASS_PERCENT}%.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          <Group title="What do you want to take?">
            <div className="space-y-2" role="radiogroup" aria-label="Type of exam">
              {kindOptions.map((opt) => {
                const active = settings.kind === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setKind(opt.id)}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active ? "border-primary bg-primary/10" : "border-foreground/25 hover:bg-foreground/10"
                    )}
                  >
                    <span className={cn("mt-0.5", active ? "text-primary" : "text-foreground/70")}>{opt.icon}</span>
                    <span className="flex flex-col gap-0.5">
                      <span className={cn("text-sm font-semibold", active && "text-primary")}>{opt.title}</span>
                      <span className="text-xs leading-snug text-foreground/65">{opt.description}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </Group>

          {settings.kind === "quiz" && (
            <Group title="Choose a quiz">
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Quiz">
                {quizOptions.map((q) => (
                  <Chip
                    key={q.id}
                    active={settings.quizId === q.id}
                    onClick={() => update({ quizId: q.id })}
                    className="flex flex-col items-center gap-0.5 px-1 py-2.5 text-center"
                  >
                    <span>{q.label}</span>
                    <span className="text-[11px] font-normal text-foreground/65">
                      {quizCounts[q.id] ?? 0} questions
                    </span>
                  </Chip>
                ))}
              </div>
            </Group>
          )}

          {settings.kind === "chapter" && (
            <Group
              title="Choose chapter(s)"
              hint="Pick one chapter, or several to combine them."
              action={
                settings.chapters.length > 0 ? (
                  <button
                    type="button"
                    className="-my-2 rounded px-1 py-2.5 text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => update({ chapters: [] })}
                  >
                    Remove selection ({settings.chapters.length})
                  </button>
                ) : null
              }
            >
              <ChapterChecklist
                chapters={allChapters}
                selected={settings.chapters}
                counts={chapterCounts}
                onToggle={toggleChapter}
                idPrefix="exam-chapter"
              />
            </Group>
          )}

          <Group title="Time limit">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5" role="radiogroup" aria-label="Time limit">
              {EXAM_TIME_OPTIONS.map((t) => (
                <Chip
                  key={t.min}
                  active={settings.timeLimitMin === t.min}
                  onClick={() => update({ timeLimitMin: t.min })}
                  className="px-1 text-center text-xs sm:text-sm"
                >
                  {t.label}
                </Chip>
              ))}
            </div>
          </Group>

          <Group title="Feedback">
            <div className="space-y-2" role="radiogroup" aria-label="Feedback">
              {feedbackOptions.map((opt) => {
                const active = settings.feedback === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => update({ feedback: opt.id })}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active ? "border-primary bg-primary/10" : "border-foreground/25 hover:bg-foreground/10"
                    )}
                  >
                    <span className={cn("mt-0.5", active ? "text-primary" : "text-foreground/70")}>{opt.icon}</span>
                    <span className="flex flex-col gap-0.5">
                      <span className={cn("text-sm font-semibold", active && "text-primary")}>{opt.title}</span>
                      <span className="text-xs leading-snug text-foreground/65">{opt.description}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </Group>

          <Group title="More options">
            <div className="space-y-2">
              {showShuffleQuestions && (
                <ToggleRow
                  id="exam-shuffle-questions"
                  icon={<Dices className="h-4 w-4" />}
                  title="Randomize question order"
                  description="Off = questions follow the order of the course slides."
                  checked={settings.shuffleQuestions}
                  onChange={(v) => update({ shuffleQuestions: v })}
                />
              )}
              <ToggleRow
                id="exam-shuffle"
                icon={<Shuffle className="h-4 w-4" />}
                title="Shuffle answer choices"
                description="Change the order of the choices in every question."
                checked={settings.shuffleOptions}
                onChange={(v) => update({ shuffleOptions: v })}
              />
              {showIncludeOld && (
                <ToggleRow
                  id="exam-old"
                  icon={<Archive className="h-4 w-4" />}
                  title="Include old questions"
                  description={`Also draw from the ${oldPool.length} older questions.`}
                  checked={settings.includeOld}
                  onChange={(v) => update({ includeOld: v })}
                />
              )}
            </div>
          </Group>
        </div>

        <DialogFooter className="flex-col gap-3 border-t border-border bg-background p-4 sm:flex-col sm:space-x-0">
          <p className="flex items-center justify-center gap-1.5 text-center text-sm text-foreground/80" aria-live="polite">
            {questionCount === 0 ? (
              <span className="text-amber-400">
                {settings.kind === "chapter" && settings.chapters.length === 0
                  ? "Choose at least one chapter."
                  : "No questions available for this selection."}
              </span>
            ) : (
              <>
                <Timer className="h-4 w-4 shrink-0 text-primary" />
                <span>
                  <strong>{examLabel(settings)}</strong> · {questionCount} questions · {timeLabel} · {modeLabel}
                </span>
              </>
            )}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" className="h-11 border-foreground/30" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button className="h-11 flex-1 text-base font-semibold" onClick={handleStart} disabled={questionCount === 0}>
              <Play className="mr-2 h-4 w-4" />
              Start {settings.kind === "mock" ? "Exam" : settings.kind === "quiz" ? "Quiz" : "Test"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
