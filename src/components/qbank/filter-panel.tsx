// src/components/qbank/filter-panel.tsx
"use client";

import * as React from "react";
import { ArrowDownAZ, ArrowUpAZ, Archive, Bookmark, CalendarClock, Layers, Link2, Shuffle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Chip, ChapterChecklist, Group, ToggleRow } from "./choice-controls";
import type { FilterState, QuestionSection, SortType } from "./filter-sheet";
import { questionTypeOptions, quizOptions, RECENT_DAYS } from "./filter-config";

/* ---------- panel ---------- */

type FilterPanelProps = {
  filters: FilterState;
  setFilters: (filters: FilterState) => void;
  chapters: string[];
  chapterCounts: Record<string, number>;
  sort: SortType;
  setSort: React.Dispatch<React.SetStateAction<SortType>>;
  hideQuiz?: boolean;
  section: QuestionSection;
  onSectionChange: (section: QuestionSection) => void;
  currentCount: number;
  oldCount: number;
};

const sortOptions: { id: SortType; label: string; icon: React.ReactNode }[] = [
  { id: "chapter_asc", label: "Ch. 1 → 16", icon: <ArrowDownAZ className="h-4 w-4" /> },
  { id: "chapter_desc", label: "Ch. 16 → 1", icon: <ArrowUpAZ className="h-4 w-4" /> },
  { id: "random", label: "Random", icon: <Shuffle className="h-4 w-4" /> },
];

export default function FilterPanel({
  filters,
  setFilters,
  chapters,
  chapterCounts,
  sort,
  setSort,
  hideQuiz = false,
  section,
  onSectionChange,
  currentCount,
  oldCount,
}: FilterPanelProps) {
  const toggleIn = (key: "chapter" | "questionType", value: string) => {
    const cur = filters[key] ?? [];
    setFilters({
      ...filters,
      [key]: cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value],
    });
  };

  return (
    <div className="space-y-7 p-5">
      {/* Section (only when there are old questions) */}
      {oldCount > 0 && (
        <Group title="Show" hint="Old Questions holds the oldest questions in the bank.">
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Question section">
            {(
              [
                { id: "current", label: "Questions", count: currentCount, icon: <Layers className="h-4 w-4" /> },
                { id: "old", label: "Old Questions", count: oldCount, icon: <Archive className="h-4 w-4" /> },
              ] as const
            ).map((opt) => (
              <Chip
                key={opt.id}
                active={section === opt.id}
                onClick={() => section !== opt.id && onSectionChange(opt.id)}
                className="flex flex-col items-start gap-0.5"
              >
                <span className="flex items-center gap-1.5">
                  {opt.icon}
                  {opt.label}
                </span>
                <span className="text-xs font-normal text-foreground/65">{opt.count} questions</span>
              </Chip>
            ))}
          </div>
        </Group>
      )}

      {/* Sort */}
      <Group title="Sort by">
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Sort questions">
          {sortOptions.map((opt) => (
            <Chip
              key={opt.id}
              active={sort === opt.id}
              onClick={() => setSort(opt.id)}
              className="flex min-h-[3.25rem] flex-col items-center justify-center gap-1 px-1.5 text-center text-xs sm:text-sm"
            >
              {opt.icon}
              <span className="whitespace-nowrap">{opt.label}</span>
            </Chip>
          ))}
        </div>
      </Group>

      {/* Quiz */}
      {!hideQuiz && (
        <Group title="Quiz" hint="The questions are split in order into 6 equal quizzes.">
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Quiz">
            <Chip
              active={filters.quiz === "all"}
              onClick={() => setFilters({ ...filters, quiz: "all" })}
              className="flex flex-col items-center gap-0.5 text-center"
            >
              <span>All</span>
              <span className="text-[11px] font-normal text-foreground/65">{currentCount}</span>
            </Chip>
            {quizOptions.map((q) => (
              <Chip
                key={q.id}
                active={filters.quiz === q.id}
                onClick={() => setFilters({ ...filters, quiz: filters.quiz === q.id ? "all" : q.id })}
                className="flex flex-col items-center gap-0.5 text-center"
              >
                <span>{q.label}</span>
                <span className="text-[11px] font-normal text-foreground/65">{q.range}</span>
              </Chip>
            ))}
          </div>
        </Group>
      )}

      {/* Chapters */}
      <Group
        title="Chapter"
        action={
          // no chapter selected = all chapters are shown, so the action only appears once a selection exists
          filters.chapter.length > 0 ? (
            <button
              type="button"
              className="-my-2 rounded px-1 py-2.5 text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => setFilters({ ...filters, chapter: [] })}
            >
              Remove selection ({filters.chapter.length})
            </button>
          ) : null
        }
      >
        <ChapterChecklist
          chapters={chapters}
          selected={filters.chapter}
          counts={chapterCounts}
          onToggle={(chapter) => toggleIn("chapter", chapter)}
          idPrefix="chapter"
        />
      </Group>

      {/* Type */}
      <Group title="Question type">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Question type">
          {questionTypeOptions.map((t) => (
            <Chip
              key={t.id}
              role="checkbox"
              active={filters.questionType.includes(t.id)}
              onClick={() => toggleIn("questionType", t.id)}
            >
              {t.label}
            </Chip>
          ))}
        </div>
      </Group>

      {/* Quick filters */}
      <Group title="More options">
        <div className="space-y-2">
          <ToggleRow
            id="recent-only"
            icon={<CalendarClock className="h-4 w-4" />}
            title="Added in the last month"
            description={`Only questions added within the last ${RECENT_DAYS} days.`}
            checked={!!filters.recentOnly}
            onChange={(v) => setFilters({ ...filters, recentOnly: v })}
          />
          <ToggleRow
            id="saved-only"
            icon={<Bookmark className="h-4 w-4" />}
            title="Saved questions"
            description="Only questions you bookmarked."
            checked={filters.showSavedOnly}
            onChange={(v) => setFilters({ ...filters, showSavedOnly: v })}
          />
          <ToggleRow
            id="group-similar"
            icon={<Link2 className="h-4 w-4" />}
            title="Group similar options"
            description="Put questions with similar choices next to each other."
            checked={!!filters.groupSimilarOptions}
            onChange={(v) => setFilters({ ...filters, groupSimilarOptions: v })}
          />
        </div>
      </Group>
    </div>
  );
}
