// src/components/qbank/filter-sheet.tsx
"use client";

import * as React from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import FilterPanel from "./filter-panel";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "../ui/button";
import { useSwipeDismiss } from "@/hooks/use-swipe-dismiss";

export type SortType = "chapter_asc" | "chapter_desc" | "random";
export type QuestionSection = "current" | "old";

export type FilterState = {
  chapter: string[];
  questionType: string[];
  showSavedOnly: boolean;
  quiz: string;
  recentOnly: boolean;
  groupSimilarOptions: boolean;
};

type FilterSheetProps = {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  filters: FilterState;
  setFilters: (filters: FilterState) => void;
  chapters: string[];
  chapterCounts: Record<string, number>;
  sort: SortType;
  setSort: React.Dispatch<React.SetStateAction<SortType>>;
  disabled?: boolean;
  hideQuiz?: boolean;
  section: QuestionSection;
  onSectionChange: (section: QuestionSection) => void;
  currentCount: number;
  oldCount: number;
  onClearAll: () => void;
  /** number of questions the current filters produce (live) */
  resultCount: number;
  /** number of active filter groups (for the badge / reset button) */
  activeCount: number;
};

export default function FilterSheet({
  isOpen,
  setIsOpen,
  filters,
  setFilters,
  chapters,
  chapterCounts,
  sort,
  setSort,
  disabled = false,
  hideQuiz = false,
  section,
  onSectionChange,
  currentCount,
  oldCount,
  onClearAll,
  resultCount,
  activeCount,
}: FilterSheetProps) {
  // phones: swipe the panel to the left (right-to-left) to close it
  const swipe = useSwipeDismiss({ direction: "left", onDismiss: () => setIsOpen(false) });
  React.useEffect(() => {
    if (isOpen) swipe.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetContent side="left" className="flex w-full flex-col gap-0 p-0 sm:max-w-md" {...swipe.bind}>
        <SheetHeader className="space-y-1 border-b border-border p-5 pr-12 text-left">
          <SheetTitle className="flex items-center gap-2 font-headline text-xl">
            <SlidersHorizontal className={cn("h-5 w-5 text-primary", disabled && "text-foreground/65")} />
            Filters
            {activeCount > 0 && (
              <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold leading-none text-primary-foreground">
                {activeCount}
              </span>
            )}
          </SheetTitle>
          <SheetDescription className="text-foreground/65">
            {disabled ? "Filters are disabled during Exam Mode." : "Results update instantly as you choose."}
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className={cn("flex-1", disabled && "pointer-events-none opacity-50")}>
          <FilterPanel
            filters={filters}
            setFilters={setFilters}
            chapters={chapters}
            chapterCounts={chapterCounts}
            sort={sort}
            setSort={setSort}
            hideQuiz={hideQuiz}
            section={section}
            onSectionChange={onSectionChange}
            currentCount={currentCount}
            oldCount={oldCount}
          />
        </ScrollArea>

        <SheetFooter className="flex-row gap-2 border-t border-border bg-background p-4 sm:space-x-0">
          <Button
            variant="outline"
            className="h-11 border-foreground/30"
            onClick={onClearAll}
            disabled={disabled || activeCount === 0}
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Reset
          </Button>
          <Button className="h-11 flex-1 text-base font-semibold" onClick={() => setIsOpen(false)}>
            Show {resultCount} {resultCount === 1 ? "question" : "questions"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
