// src/components/qbank/exam-results-dialog.tsx
"use client";

import * as React from "react";
import { CheckCircle2, CircleSlash, Clock, LogOut, RotateCcw, Search, Trophy, XCircle } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { parseChapter } from "./filter-config";
import { PASS_PERCENT, formatDuration, type ExamResult } from "./exam-config";

type ExamResultsDialogProps = {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  result: ExamResult | null;
  /** e.g. "Quiz 3", "Mock exam", "Chapter 5 test" */
  label?: string;
  onReviewAll: () => void;
  onReviewMistakes: () => void;
  onNewExam: () => void;
  onExit: () => void;
};

const barColor = (p: number) => (p >= PASS_PERCENT ? "bg-green-500" : p >= 60 ? "bg-amber-400" : "bg-red-500");

export function ExamResultsDialog({
  isOpen,
  setIsOpen,
  result,
  label,
  onReviewAll,
  onReviewMistakes,
  onNewExam,
  onExit,
}: ExamResultsDialogProps) {
  if (!result) return null;
  const mistakes = result.wrong + result.unanswered;
  const weakest = result.byChapter.filter((c) => c.percent < PASS_PERCENT).slice(0, 3);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="flex max-h-[92vh] w-[calc(100%-1.5rem)] max-w-lg flex-col gap-0 p-0">
        <DialogHeader className="space-y-1 border-b border-border p-5 pr-12 text-left">
          <DialogTitle className="flex items-center gap-2 font-headline text-2xl">
            <Trophy className={cn("h-6 w-6", result.passed ? "text-green-400" : "text-primary")} />
            {label ? `${label} ` : ""}{result.timedOut ? "- time's up" : "complete"}
          </DialogTitle>
          <DialogDescription className="text-foreground/65">
            {result.passed
              ? "Well done, you passed this practice exam."
              : `The pass mark is ${PASS_PERCENT}%. Review your mistakes and try again.`}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {/* score */}
          <div
            className={cn(
              "flex items-center gap-4 rounded-xl border p-4",
              result.passed ? "border-green-500/50 bg-green-500/10" : "border-red-500/50 bg-red-500/10"
            )}
          >
            <div className="text-5xl font-extrabold tabular-nums leading-none">{result.percent}%</div>
            <div className="min-w-0">
              <span
                className={cn(
                  "inline-block rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide",
                  result.passed ? "bg-green-500 text-black" : "bg-red-500 text-white"
                )}
              >
                {result.passed ? "Passed" : "Not passed"}
              </span>
              <p className="mt-1 text-sm text-foreground/80">
                {result.correct} of {result.total} correct
              </p>
            </div>
          </div>

          {/* stats */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat icon={<CheckCircle2 className="h-4 w-4 text-green-400" />} label="Correct" value={result.correct} />
            <Stat icon={<XCircle className="h-4 w-4 text-red-400" />} label="Wrong" value={result.wrong} />
            <Stat icon={<CircleSlash className="h-4 w-4 text-foreground/70" />} label="Unanswered" value={result.unanswered} />
            <Stat
              icon={<Clock className="h-4 w-4 text-primary" />}
              label="Time used"
              value={formatDuration(result.timeSpentSec)}
              sub={result.timeLimitSec ? `of ${Math.round(result.timeLimitSec / 60)} min` : undefined}
              small
            />
          </div>

          {/* chapters */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground/70">By chapter</h3>
            {weakest.length > 0 && (
              <p className="rounded-lg border border-amber-400/40 bg-amber-400/10 p-3 text-sm text-foreground/90">
                <strong>Focus on:</strong>{" "}
                {weakest.map((c) => `Ch. ${parseChapter(c.chapter).num || c.chapter} (${c.percent}%)`).join(", ")}
              </p>
            )}
            <ul className="space-y-3">
              {result.byChapter.map((c) => {
                const { num, title } = parseChapter(c.chapter);
                return (
                  <li key={c.chapter}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate">
                        {num && <span className="mr-1.5 font-semibold">{num}.</span>}
                        {title}
                      </span>
                      <span className="shrink-0 tabular-nums text-foreground/80">
                        {c.correct}/{c.total} · <strong>{c.percent}%</strong>
                      </span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-foreground/15">
                      <div className={cn("h-full rounded-full", barColor(c.percent))} style={{ width: `${c.percent}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <div className="space-y-2 border-t border-border p-4">
          <div className="flex gap-2">
            <Button className="h-11 flex-1 font-semibold" onClick={onReviewAll}>
              <Search className="mr-2 h-4 w-4" />
              Review answers
            </Button>
            {mistakes > 0 && (
              <Button variant="outline" className="h-11 flex-1 border-foreground/30" onClick={onReviewMistakes}>
                <XCircle className="mr-2 h-4 w-4" />
                Mistakes ({mistakes})
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="h-11 flex-1 border-foreground/30" onClick={onNewExam}>
              <RotateCcw className="mr-2 h-4 w-4" />
              New exam
            </Button>
            <Button variant="ghost" className="h-11 flex-1" onClick={onExit}>
              <LogOut className="mr-2 h-4 w-4" />
              Exit
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Stat({
  icon,
  label,
  value,
  sub,
  small,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  sub?: string;
  small?: boolean;
}) {
  return (
    <div className="rounded-lg border border-foreground/20 p-3">
      <div className="flex items-center gap-1.5 text-xs text-foreground/70">
        {icon}
        {label}
      </div>
      <div className={cn("mt-1 font-bold tabular-nums", small ? "text-base" : "text-2xl")}>{value}</div>
      {sub && <div className="text-xs text-foreground/65">{sub}</div>}
    </div>
  );
}
