// src/components/qbank/exam-options-dialog.tsx
"use client";

import * as React from "react";
import { Archive, ClipboardCheck, GraduationCap, Play, Shuffle, Timer } from "lucide-react";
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
import {
  DEFAULT_EXAM_SETTINGS,
  EXAM_COUNT_OPTIONS,
  EXAM_TIME_OPTIONS,
  PASS_PERCENT,
  getExamPool,
  loadExamSettings,
  saveExamSettings,
  type ExamFeedback,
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
  const [customChapters, setCustomChapters] = React.useState(false);

  // load the last used settings every time the dialog opens
  React.useEffect(() => {
    if (!isOpen) return;
    const saved = loadExamSettings();
    setSettings(saved);
    setCustomChapters(saved.chapters.length > 0);
  }, [isOpen]);

  const update = (patch: Partial<ExamSettings>) => setSettings((s) => ({ ...s, ...patch }));

  const allChapters = React.useMemo(() => {
    const set = new Set<string>();
    [...currentPool, ...oldPool].forEach((q) => q.chapter && set.add(q.chapter));
    return [...set].sort((a, b) => chapterNumber(a) - chapterNumber(b));
  }, [currentPool, oldPool]);

  // questions per chapter, given the "include old questions" choice
  const chapterCounts = React.useMemo(() => {
    const counts: Record<string, number> = {};
    getExamPool(currentPool, oldPool, { chapters: [], includeOld: settings.includeOld }).forEach((q) => {
      counts[q.chapter] = (counts[q.chapter] ?? 0) + 1;
    });
    return counts;
  }, [currentPool, oldPool, settings.includeOld]);

  const effectiveChapters = customChapters ? settings.chapters : [];
  const available =
    customChapters && settings.chapters.length === 0
      ? 0
      : getExamPool(currentPool, oldPool, { chapters: effectiveChapters, includeOld: settings.includeOld }).length;
  const questionCount = Math.min(settings.count, available);

  const timeLabel = settings.timeLimitMin ? `${settings.timeLimitMin} min` : "No time limit";
  const modeLabel = settings.feedback === "after" ? "Exam mode" : "Practice mode";

  const toggleChapter = (chapter: string) =>
    update({
      chapters: settings.chapters.includes(chapter)
        ? settings.chapters.filter((c) => c !== chapter)
        : [...settings.chapters, chapter],
    });

  const handleStart = () => {
    const finalSettings: ExamSettings = { ...settings, chapters: effectiveChapters };
    saveExamSettings(finalSettings);
    onStartExam(finalSettings);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="flex max-h-[92vh] w-[calc(100%-1.5rem)] max-w-lg flex-col gap-0 p-0">
        <DialogHeader className="space-y-1 border-b border-border p-5 pr-12 text-left">
          <DialogTitle className="flex items-center gap-2 font-headline text-2xl">
            <ClipboardCheck className="h-6 w-6 text-primary" />
            Practice Exam
          </DialogTitle>
          <DialogDescription className="text-foreground/65">
            Build an exam from the question bank. Pass mark: {PASS_PERCENT}%.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          <Group title="Number of questions">
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Number of questions">
              {EXAM_COUNT_OPTIONS.map((n) => (
                <Chip
                  key={n}
                  active={settings.count === n}
                  onClick={() => update({ count: n })}
                  className="py-3 text-center text-base"
                >
                  {n}
                </Chip>
              ))}
            </div>
          </Group>

          <Group title="Topics">
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Topics">
              <Chip active={!customChapters} onClick={() => setCustomChapters(false)} className="text-center">
                All chapters
              </Chip>
              <Chip active={customChapters} onClick={() => setCustomChapters(true)} className="text-center">
                Choose chapters
              </Chip>
            </div>
            {customChapters && (
              <ChapterChecklist
                chapters={allChapters}
                selected={settings.chapters}
                counts={chapterCounts}
                onToggle={toggleChapter}
                idPrefix="exam-chapter"
              />
            )}
          </Group>

          <Group title="Time limit">
            <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Time limit">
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
              <ToggleRow
                id="exam-shuffle"
                icon={<Shuffle className="h-4 w-4" />}
                title="Shuffle answer choices"
                description="Change the order of the choices in every question."
                checked={settings.shuffleOptions}
                onChange={(v) => update({ shuffleOptions: v })}
              />
              {oldPool.length > 0 && (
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
            {available === 0 ? (
              <span className="text-amber-400">
                {customChapters && settings.chapters.length === 0
                  ? "Choose at least one chapter."
                  : "No questions available for this selection."}
              </span>
            ) : (
              <>
                <Timer className="h-4 w-4 text-primary" />
                <span>
                  <strong>{questionCount}</strong> questions · {timeLabel} · {modeLabel}
                </span>
              </>
            )}
          </p>
          {available > 0 && available < settings.count && (
            <p className="-mt-1 text-center text-xs text-foreground/65">
              Only {available} questions match, so the exam will have {available}.
            </p>
          )}
          <div className="flex gap-2">
            <Button variant="outline" className="h-11 border-foreground/30" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button className="h-11 flex-1 text-base font-semibold" onClick={handleStart} disabled={available === 0}>
              <Play className="mr-2 h-4 w-4" />
              Start Exam
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
