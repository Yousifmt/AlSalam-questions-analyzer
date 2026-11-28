// src/components/qbank/choice-controls.tsx
// Small form controls shared by the filter panel and the exam setup dialog.
"use client";

import * as React from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { parseChapter } from "./filter-config";

export function Group({
  title,
  hint,
  action,
  children,
}: {
  title: string;
  hint?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground/70">{title}</h3>
          {hint && <p className="mt-0.5 text-xs text-foreground/65">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Chip({
  active,
  onClick,
  children,
  className,
  role = "radio",
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
  role?: "radio" | "checkbox";
}) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={active}
      onClick={onClick}
      className={cn(
        "rounded-lg border px-3 py-2 text-sm transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "border-primary bg-primary/15 font-medium text-primary"
          : "border-foreground/25 text-foreground hover:bg-foreground/10",
        className
      )}
    >
      {children}
    </button>
  );
}

export function ToggleRow({
  id,
  icon,
  title,
  description,
  checked,
  onChange,
}: {
  id: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors",
        checked ? "border-primary/60 bg-primary/10" : "border-foreground/25"
      )}
    >
      <Label htmlFor={id} className="flex flex-1 cursor-pointer items-start gap-3">
        <span className={cn("mt-0.5", checked ? "text-primary" : "text-foreground/70")}>{icon}</span>
        <span className="flex flex-col gap-0.5">
          <span className="text-sm font-medium leading-tight">{title}</span>
          <span className="text-xs font-normal leading-snug text-foreground/65">{description}</span>
        </span>
      </Label>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        className="data-[state=unchecked]:bg-foreground/35"
      />
    </div>
  );
}

/** Checkbox list of chapters: number badge, title and the number of questions. */
export function ChapterChecklist({
  chapters,
  selected,
  counts,
  onToggle,
  idPrefix,
}: {
  chapters: string[];
  selected: string[];
  counts: Record<string, number>;
  onToggle: (chapter: string) => void;
  idPrefix: string;
}) {
  return (
    <div className="divide-y divide-foreground/10 overflow-hidden rounded-lg border border-foreground/25">
      {chapters.map((chapter) => {
        const { num, title } = parseChapter(chapter);
        const checked = selected.includes(chapter);
        return (
          <label
            key={chapter}
            htmlFor={`${idPrefix}-${chapter}`}
            className={cn(
              "flex cursor-pointer items-center gap-3 px-3 py-2.5 transition-colors",
              checked ? "bg-primary/10" : "hover:bg-foreground/5"
            )}
          >
            <Checkbox id={`${idPrefix}-${chapter}`} checked={checked} onCheckedChange={() => onToggle(chapter)} />
            {num && (
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold",
                  checked ? "bg-primary text-primary-foreground" : "bg-foreground/10 text-foreground/80"
                )}
              >
                {num}
              </span>
            )}
            <span className="flex-1 text-sm leading-snug">{title}</span>
            <span className="text-xs tabular-nums text-foreground/65">{counts[chapter] ?? 0}</span>
          </label>
        );
      })}
      {chapters.length === 0 && <p className="p-3 text-xs text-foreground/65">No chapters found.</p>}
    </div>
  );
}
