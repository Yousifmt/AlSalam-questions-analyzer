// src/components/qbank/exam-navigator-dialog.tsx
"use client";

import * as React from "react";
import { LogOut } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Question } from "@/types";
import { Chip } from "./choice-controls";
import { isAnswered, type AnswerStatus, type UserAnswer } from "./exam-config";

type Filter = "all" | "unanswered" | "flagged" | "mistakes";

type ExamNavigatorDialogProps = {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  questions: Question[];
  answers: Record<string, UserAnswer>;
  flaggedIds: string[];
  /** present once the exam is submitted (review mode) */
  status?: Record<string, AnswerStatus>;
  onJump: (questionId: string) => void;
  /** running exam only: leave without submitting */
  onExit?: () => void;
};

export function ExamNavigatorDialog({
  isOpen,
  setIsOpen,
  questions,
  answers,
  flaggedIds,
  status,
  onJump,
  onExit,
}: ExamNavigatorDialogProps) {
  const [filter, setFilter] = React.useState<Filter>("all");
  const review = !!status;

  React.useEffect(() => {
    if (isOpen) setFilter("all");
  }, [isOpen]);

  const items = questions.map((q, i) => ({
    q,
    number: i + 1,
    answered: isAnswered(answers[q.id]),
    flagged: flaggedIds.includes(q.id),
    result: status?.[q.id],
  }));

  const counts = {
    unanswered: items.filter((i) => !i.answered).length,
    flagged: items.filter((i) => i.flagged).length,
    mistakes: items.filter((i) => i.result && i.result !== "correct").length,
  };

  const visible = items.filter((i) => {
    if (filter === "unanswered") return !i.answered;
    if (filter === "flagged") return i.flagged;
    if (filter === "mistakes") return i.result && i.result !== "correct";
    return true;
  });

  const cellClass = (i: (typeof items)[number]) => {
    if (review) {
      if (i.result === "correct") return "border-green-500 bg-green-500/20 text-green-300";
      if (i.result === "wrong") return "border-red-500 bg-red-500/20 text-red-300";
      return "border-dashed border-foreground/40 text-foreground/70";
    }
    return i.answered ? "border-primary bg-primary/20 text-primary" : "border-foreground/25 text-foreground";
  };

  const jump = (id: string) => {
    setIsOpen(false);
    // let the dialog close first so scrolling is not blocked by its scroll lock
    window.setTimeout(() => onJump(id), 150);
  };

  const filters: { id: Filter; label: string; count?: number }[] = review
    ? [
        { id: "all", label: "All" },
        { id: "mistakes", label: "Mistakes", count: counts.mistakes },
        { id: "flagged", label: "Flagged", count: counts.flagged },
      ]
    : [
        { id: "all", label: "All" },
        { id: "unanswered", label: "Unanswered", count: counts.unanswered },
        { id: "flagged", label: "Flagged", count: counts.flagged },
      ];

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="flex max-h-[90vh] w-[calc(100%-1.5rem)] max-w-lg flex-col gap-0 p-0">
        <DialogHeader className="space-y-1 border-b border-border p-5 pr-12 text-left">
          <DialogTitle className="font-headline text-xl">Question map</DialogTitle>
          <DialogDescription className="text-foreground/65">
            Tap a number to jump to that question.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Show">
            {filters.map((f) => (
              <Chip key={f.id} active={filter === f.id} onClick={() => setFilter(f.id)} className="py-1.5">
                {f.label}
                {f.count !== undefined && <span className="ml-1.5 tabular-nums text-foreground/65">{f.count}</span>}
              </Chip>
            ))}
          </div>

          {visible.length === 0 ? (
            <p className="py-6 text-center text-sm text-foreground/65">Nothing here. 🎉</p>
          ) : (
            <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
              {visible.map((i) => (
                <button
                  key={i.q.id}
                  type="button"
                  onClick={() => jump(i.q.id)}
                  aria-label={`Question ${i.number}${i.flagged ? ", flagged" : ""}${
                    review ? `, ${i.result}` : i.answered ? ", answered" : ", unanswered"
                  }`}
                  className={cn(
                    "relative flex h-11 items-center justify-center rounded-lg border text-sm font-semibold tabular-nums transition-colors",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring hover:brightness-125",
                    cellClass(i)
                  )}
                >
                  {i.number}
                  {i.flagged && (
                    <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[9px] text-black">
                      ⚑
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-foreground/70">
            {review ? (
              <>
                <Legend className="border-green-500 bg-green-500/20" label="Correct" />
                <Legend className="border-red-500 bg-red-500/20" label="Wrong" />
                <Legend className="border-dashed border-foreground/40" label="Not answered" />
              </>
            ) : (
              <>
                <Legend className="border-primary bg-primary/20" label="Answered" />
                <Legend className="border-foreground/25" label="Unanswered" />
              </>
            )}
            <Legend className="border-amber-400 bg-amber-400" label="Flagged" />
          </ul>
        </div>

        {onExit && (
          <div className="border-t border-border p-4">
            <Button
              variant="outline"
              className="h-11 w-full border-red-500/50 text-red-400 hover:bg-red-500/10 hover:text-red-300"
              onClick={() => {
                setIsOpen(false);
                onExit();
              }}
            >
              <LogOut className="mr-2 h-4 w-4" />
              Exit exam without submitting
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span className={cn("h-3.5 w-3.5 rounded border", className)} />
      {label}
    </li>
  );
}
