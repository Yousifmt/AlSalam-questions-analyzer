// src/components/qbank/exam-bar.tsx
"use client";

import * as React from "react";
import { BarChart3, CheckCheck, Clock, LayoutGrid, LogOut, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { formatClock, type ExamResult } from "./exam-config";

type RunningProps = {
  phase: "running";
  total: number;
  answered: number;
  flagged: number;
  startedAt: number;
  /** 0 = no limit */
  timeLimitSec: number;
  onTimeUp: () => void;
  onOpenNavigator: () => void;
  onSubmit: () => void;
};

type ReviewProps = {
  phase: "review";
  result: ExamResult;
  mistakesOnly: boolean;
  onToggleMistakes: () => void;
  onOpenResults: () => void;
  onOpenNavigator: () => void;
  onExit: () => void;
};

export type ExamBarProps = RunningProps | ReviewProps;

/** Seconds since `startedAt`, re-rendered every second. */
function useElapsed(startedAt: number, running: boolean) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [running]);
  return Math.max(0, Math.floor((now - startedAt) / 1000));
}

function RunningBar({ total, answered, flagged, startedAt, timeLimitSec, onTimeUp, onOpenNavigator, onSubmit }: RunningProps) {
  const elapsed = useElapsed(startedAt, true);
  const remaining = timeLimitSec > 0 ? Math.max(0, timeLimitSec - elapsed) : null;

  // fire once when the countdown reaches zero
  const firedRef = React.useRef(false);
  React.useEffect(() => {
    if (remaining === 0 && !firedRef.current) {
      firedRef.current = true;
      onTimeUp();
    }
  }, [remaining, onTimeUp]);

  const low = remaining !== null && remaining <= 300;
  const critical = remaining !== null && remaining <= 60;
  const percent = total ? Math.round((answered / total) * 100) : 0;

  return (
    <div className="mx-auto flex h-full max-w-screen-lg items-center gap-2 px-3 sm:gap-3 sm:px-4">
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2 text-xs sm:text-sm">
          <span className="truncate font-semibold">
            {answered} / {total} <span className="hidden font-normal text-foreground/65 min-[360px]:inline">answered</span>
          </span>
          {flagged > 0 && <span className="shrink-0 text-amber-400">⚑ {flagged}</span>}
        </div>
        <Progress value={percent} className="mt-1 h-1.5" aria-label="Answered questions" />
      </div>

      <div
        className={cn(
          "flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 font-mono text-sm font-semibold tabular-nums",
          critical
            ? "animate-pulse border-red-500/70 bg-red-500/15 text-red-400"
            : low
              ? "border-amber-400/60 bg-amber-400/10 text-amber-400"
              : "border-foreground/25"
        )}
        role="timer"
        aria-label={remaining !== null ? `Time remaining ${formatClock(remaining)}` : `Time elapsed ${formatClock(elapsed)}`}
      >
        <Clock className="h-4 w-4" />
        {formatClock(remaining ?? elapsed)}
      </div>

      <Button
        variant="outline"
        size="icon"
        className="h-10 w-10 shrink-0 border-foreground/30"
        onClick={onOpenNavigator}
        aria-label="Question map"
      >
        <LayoutGrid className="h-5 w-5" />
      </Button>

      <Button className="h-10 shrink-0 gap-1.5 px-3 font-semibold sm:px-4" onClick={onSubmit}>
        <CheckCheck className="h-4 w-4" />
        Submit
      </Button>
    </div>
  );
}

function ReviewBar({ result, mistakesOnly, onToggleMistakes, onOpenResults, onOpenNavigator, onExit }: ReviewProps) {
  const mistakes = result.wrong + result.unanswered;
  return (
    <div className="mx-auto flex h-full max-w-screen-lg items-center gap-2 px-3 sm:gap-3 sm:px-4">
      <button
        type="button"
        onClick={onOpenResults}
        className={cn(
          "flex h-10 shrink-0 items-center gap-2 rounded-lg border px-3 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          result.passed ? "border-green-500/60 bg-green-500/15 text-green-400" : "border-red-500/60 bg-red-500/15 text-red-400"
        )}
        aria-label="Show exam results"
      >
        {result.percent}%
        <span className="text-xs font-semibold uppercase">{result.passed ? "Pass" : "Fail"}</span>
      </button>

      <div className="min-w-0 flex-1 text-xs leading-tight sm:text-sm">
        <div className="truncate font-semibold">Review</div>
        <div className="truncate text-foreground/65">
          {result.correct} correct · {mistakes} to review
        </div>
      </div>

      {mistakes > 0 && (
        <button
          type="button"
          role="switch"
          aria-checked={mistakesOnly}
          onClick={onToggleMistakes}
          className={cn(
            "flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm",
            mistakesOnly ? "border-primary bg-primary/15 text-primary" : "border-foreground/25 hover:bg-foreground/10"
          )}
        >
          <XCircle className="h-4 w-4" />
          <span className="hidden min-[420px]:inline">Mistakes only</span>
          <span className="min-[420px]:hidden">Mistakes</span>
        </button>
      )}

      <Button variant="outline" size="icon" className="hidden h-10 w-10 shrink-0 border-foreground/30 sm:inline-flex" onClick={onOpenResults} aria-label="Results">
        <BarChart3 className="h-5 w-5" />
      </Button>
      <Button variant="outline" size="icon" className="h-10 w-10 shrink-0 border-foreground/30" onClick={onOpenNavigator} aria-label="Question map">
        <LayoutGrid className="h-5 w-5" />
      </Button>
      <Button variant="destructive" className="h-10 shrink-0 gap-1.5 px-3" onClick={onExit} aria-label="Exit review">
        <LogOut className="h-4 w-4" />
        <span className="hidden sm:inline">Exit</span>
      </Button>
    </div>
  );
}

/** Fixed bar shown at the top while an exam is running or being reviewed. */
export function ExamBar(props: ExamBarProps) {
  return (
    <>
      <div className="fixed inset-x-0 top-0 z-40 h-16 border-b border-border bg-background/95 backdrop-blur">
        {props.phase === "running" ? <RunningBar {...props} /> : <ReviewBar {...props} />}
      </div>
      {/* keeps the content from sliding under the fixed bar */}
      <div className="h-16" aria-hidden />
    </>
  );
}
