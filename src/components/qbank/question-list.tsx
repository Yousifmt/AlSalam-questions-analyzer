"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { type Question } from "@/types";
import QuestionCard from "./question-card";
import { type ExamMode } from "@/app/page";
import { Button } from "../ui/button";

const INITIAL_BATCH = 30;
const BATCH = 30;

type QuestionListProps = {
  questions: Question[];
  allQuestions: Question[];
  onExplainClick: (question: Question) => void;
  onDelete: (questionId: string) => void;
  onUpdate: (question: Question) => void;
  showAllAnswers: boolean;
  isExamMode?: boolean;
  savedQuestionIds: string[];
  onToggleSave: (questionId: string) => void;
  onAnswerChange: (questionId: string, answer: string | string[]) => void;
  examAnswerMode?: ExamMode;
  isExamFinished?: boolean;
  userAnswers: Record<string, string | string[]>;
  onSubmitExam: () => void;
};

export default function QuestionList({ 
    questions, 
    allQuestions, 
    onExplainClick, 
    onDelete, 
    onUpdate, 
    showAllAnswers, 
    isExamMode = false,
    savedQuestionIds,
    onToggleSave,
    onAnswerChange,
    examAnswerMode,
    isExamFinished,
    userAnswers,
    onSubmitExam,
}: QuestionListProps) {
  // Render the list progressively: rendering hundreds of cards at once is very heavy on phones.
  // Exam mode (<= 90 questions) renders everything so "Submit Exam" is always reachable.
  const [visibleCount, setVisibleCount] = React.useState(INITIAL_BATCH);
  const sentinelRef = React.useRef<HTMLDivElement | null>(null);

  // restart from the first batch only when the list itself changes (filter / sort / search),
  // not when a card is saved, answered or edited
  const listSignature = `${questions.length}|${questions[0]?.id ?? ""}|${questions[questions.length - 1]?.id ?? ""}`;
  React.useEffect(() => {
    setVisibleCount(INITIAL_BATCH);
  }, [listSignature]);

  const renderAll = isExamMode;
  const shown = renderAll ? questions : questions.slice(0, visibleCount);
  const hasMore = !renderAll && visibleCount < questions.length;

  React.useEffect(() => {
    if (!hasMore) return;
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisibleCount(questions.length);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((c) => Math.min(c + BATCH, questions.length));
        }
      },
      { rootMargin: "1500px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, visibleCount, questions.length]);

  return (
    <div className="p-4 space-y-4 max-w-screen-lg mx-auto w-full">
    {questions.length > 0 ? (
        shown.map((question, index) => (
        <QuestionCard
            key={question.id || index}
            question={question}
            allQuestions={allQuestions}
            onExplainClick={onExplainClick}
            onDelete={onDelete}
            onUpdate={onUpdate}
            showAllAnswers={showAllAnswers}
            isExamMode={isExamMode}
            questionNumber={index + 1}
            savedQuestionIds={savedQuestionIds}
            onToggleSave={onToggleSave}
            onAnswerChange={onAnswerChange}
            examAnswerMode={examAnswerMode}
            isExamFinished={isExamFinished}
            userAnswer={userAnswers[question.id] || null}
        />
        ))
    ) : (
        <div className="text-center py-16 text-gray-400">
        <h3 className="font-headline text-2xl mb-2 text-foreground">No Questions Found</h3>
        <p>Try adjusting your filters or search query.</p>
        </div>
    )}
      {hasMore && (
        <div ref={sentinelRef} className="flex items-center justify-center gap-2 py-6 text-sm text-foreground/65" aria-live="polite">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading more… ({shown.length} of {questions.length})
        </div>
      )}
      {isExamMode && !isExamFinished && questions.length > 0 && (
          <div className="py-8 flex justify-center">
              <Button size="lg" onClick={onSubmitExam}>Submit Exam</Button>
          </div>
      )}
    </div>
  );
}
