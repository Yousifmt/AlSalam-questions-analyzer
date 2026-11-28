// src/hooks/use-swipe-dismiss.ts
// Swipe-to-close for side sheets on touch screens: the panel follows the finger,
// then either slides out (swipe far/fast enough) or snaps back.
"use client";

import * as React from "react";

type Options = {
  /** the direction the finger moves to close the panel */
  direction: "left" | "right";
  onDismiss: () => void;
  /** keep the gesture off (e.g. while a dialog is not open) */
  enabled?: boolean;
};

const LOCK_DISTANCE = 10; // px before we decide if the gesture is horizontal or vertical
const DISMISS_RATIO = 0.3; // fraction of the panel width that closes it
const DISMISS_VELOCITY = 0.5; // px/ms: a quick flick also closes it
const EXIT_MS = 180;

export function useSwipeDismiss({ direction, onDismiss, enabled = true }: Options) {
  const sign = direction === "left" ? -1 : 1;
  const [offset, setOffset] = React.useState(0);
  const [dragging, setDragging] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);

  const gesture = React.useRef<{ x: number; y: number; t: number; axis: "h" | "v" | null; width: number } | null>(null);
  const offsetRef = React.useRef(0);
  const dismissRef = React.useRef(onDismiss);
  dismissRef.current = onDismiss;

  const setOffsetBoth = (v: number) => {
    offsetRef.current = v;
    setOffset(v);
  };

  const reset = React.useCallback(() => {
    gesture.current = null;
    offsetRef.current = 0;
    setOffset(0);
    setDragging(false);
    setLeaving(false);
  }, []);

  const onTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (!enabled || leaving || e.touches.length !== 1) return;
    const t = e.touches[0];
    gesture.current = { x: t.clientX, y: t.clientY, t: Date.now(), axis: null, width: e.currentTarget.getBoundingClientRect().width };
  };

  const onTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    const g = gesture.current;
    if (!g || leaving) return;
    const t = e.touches[0];
    const rawDx = t.clientX - g.x;
    const dy = t.clientY - g.y;

    if (!g.axis) {
      if (Math.abs(rawDx) < LOCK_DISTANCE && Math.abs(dy) < LOCK_DISTANCE) return;
      // horizontal, mostly sideways, and toward the closing direction -> ours; otherwise leave it to scrolling
      g.axis = Math.abs(rawDx) > Math.abs(dy) * 1.2 && rawDx * sign > 0 ? "h" : "v";
      if (g.axis === "h") setDragging(true);
    }
    if (g.axis === "h") setOffsetBoth(Math.max(0, rawDx * sign));
  };

  const finish = (cancelled: boolean) => {
    const g = gesture.current;
    gesture.current = null;
    if (!g || g.axis !== "h") return;
    setDragging(false);
    const dist = offsetRef.current;
    const velocity = dist / Math.max(1, Date.now() - g.t);
    const shouldClose = !cancelled && (dist > g.width * DISMISS_RATIO || (velocity > DISMISS_VELOCITY && dist > 40));
    if (shouldClose) {
      setLeaving(true);
      setOffsetBoth(g.width + 24);
      window.setTimeout(() => dismissRef.current(), EXIT_MS);
    } else {
      setOffsetBoth(0);
    }
  };

  const style: React.CSSProperties = {
    touchAction: "pan-y", // vertical scrolling stays native, horizontal belongs to the swipe
    ...(offset !== 0 || leaving
      ? {
          transform: `translateX(${sign * offset}px)`,
          transition: dragging ? "none" : `transform ${EXIT_MS}ms ease-out`,
        }
      : { transition: `transform ${EXIT_MS}ms ease-out` }),
    // once we slid it out ourselves, skip the built-in exit animation (it would jump back first)
    ...(leaving ? { animation: "none" } : null),
  };

  return {
    reset,
    bind: {
      onTouchStart,
      onTouchMove,
      onTouchEnd: () => finish(false),
      onTouchCancel: () => finish(true),
      style,
    },
  };
}
