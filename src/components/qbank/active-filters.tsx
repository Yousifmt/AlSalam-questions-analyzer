// src/components/qbank/active-filters.tsx
"use client";

import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FilterState, QuestionSection, SortType } from "./filter-sheet";
import { parseChapter, questionTypeOptions, quizOptions, RECENT_DAYS } from "./filter-config";

type ActiveFiltersProps = {
  filters: FilterState;
  setFilters: (filters: FilterState) => void;
  sort: SortType;
  setSort: React.Dispatch<React.SetStateAction<SortType>>;
  section: QuestionSection;
  onSectionChange: (section: QuestionSection) => void;
  onClearAll: () => void;
  resultCount: number;
  className?: string;
};

const sortLabel: Record<SortType, string> = {
  chapter_asc: "Chapter 1 → 16",
  chapter_desc: "Chapter 16 → 1",
  random: "Random",
};

function Pill({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 py-1 pl-3 pr-1 text-xs font-medium text-foreground">
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove filter ${label}`}
        className="flex h-5 w-5 items-center justify-center rounded-full text-foreground/70 transition-colors hover:bg-foreground/15 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="h-3 w-3" />
      </button>
    </span>
  );
}

export default function ActiveFilters({
  filters,
  setFilters,
  sort,
  setSort,
  section,
  onSectionChange,
  onClearAll,
  resultCount,
  className,
}: ActiveFiltersProps) {
  const pills: { key: string; label: string; remove: () => void }[] = [];

  if (section === "old") {
    pills.push({ key: "section", label: "Old Questions", remove: () => onSectionChange("current") });
  }
  if (filters.quiz !== "all") {
    const q = quizOptions.find((o) => o.id === filters.quiz);
    pills.push({
      key: "quiz",
      label: q ? `${q.label} (${q.range})` : filters.quiz,
      remove: () => setFilters({ ...filters, quiz: "all" }),
    });
  }
  for (const ch of filters.chapter) {
    const { num, title } = parseChapter(ch);
    pills.push({
      key: `ch-${ch}`,
      label: num ? `Ch. ${num}` : title,
      remove: () => setFilters({ ...filters, chapter: filters.chapter.filter((c) => c !== ch) }),
    });
  }
  for (const t of filters.questionType) {
    pills.push({
      key: `type-${t}`,
      label: questionTypeOptions.find((o) => o.id === t)?.label ?? t,
      remove: () => setFilters({ ...filters, questionType: filters.questionType.filter((x) => x !== t) }),
    });
  }
  if (filters.recentOnly) {
    pills.push({
      key: "recent",
      label: `Last ${RECENT_DAYS} days`,
      remove: () => setFilters({ ...filters, recentOnly: false }),
    });
  }
  if (filters.showSavedOnly) {
    pills.push({ key: "saved", label: "Saved", remove: () => setFilters({ ...filters, showSavedOnly: false }) });
  }
  if (filters.groupSimilarOptions) {
    pills.push({
      key: "group",
      label: "Grouped similar options",
      remove: () => setFilters({ ...filters, groupSimilarOptions: false }),
    });
  }
  if (sort !== "chapter_asc") {
    pills.push({ key: "sort", label: `Sort: ${sortLabel[sort]}`, remove: () => setSort("chapter_asc") });
  }

  if (pills.length === 0) return null;

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)} aria-label="Active filters">
      <span className="mr-1 text-sm text-muted-foreground" aria-live="polite">
        <span className="font-semibold text-foreground">{resultCount}</span>{" "}
        {resultCount === 1 ? "question" : "questions"}
      </span>
      {pills.map((p) => (
        <Pill key={p.key} label={p.label} onRemove={p.remove} />
      ))}
      <button
        type="button"
        onClick={onClearAll}
        className="ml-1 rounded text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Clear all
      </button>
    </div>
  );
}
