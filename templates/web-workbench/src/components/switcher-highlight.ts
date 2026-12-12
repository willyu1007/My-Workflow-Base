"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Duration of the one-shot landing highlight fade-out on topbar switchers. */
export const SWITCHER_HIGHLIGHT_MS = 2000;

/**
 * Coordinates a one-shot 2000ms highlight cue for topbar switchers.
 *
 * - Activates at most once per `highlight` truthy cycle, as soon as `eligible` is true
 *   (covering both SSR-populated lists and lists hydrated asynchronously right after landing).
 * - Never replays on unrelated re-renders once consumed or dismissed early.
 * - Cleans up timers on unmount or early interaction (`dismiss()`).
 */
export function useSwitcherHighlight(
  highlight: boolean,
  eligible: boolean,
): Readonly<{ highlighted: boolean; dismiss: () => void }> {
  const canHighlight = highlight && eligible;
  const [highlighted, setHighlighted] = useState(canHighlight);
  const consumedRef = useRef(canHighlight);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback((): void => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const dismiss = useCallback((): void => {
    clearTimer();
    consumedRef.current = true;
    setHighlighted(false);
  }, [clearTimer]);

  useEffect(() => {
    if (!highlight) {
      clearTimer();
      consumedRef.current = false;
      setHighlighted(false);
      return;
    }
    if (!eligible) {
      clearTimer();
      setHighlighted(false);
      return;
    }
    if (!consumedRef.current) {
      consumedRef.current = true;
      setHighlighted(true);
    }
  }, [highlight, eligible, clearTimer]);

  useEffect(() => {
    if (!highlighted) return;
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setHighlighted(false);
    }, SWITCHER_HIGHLIGHT_MS);
    return clearTimer;
  }, [highlighted, clearTimer]);

  useEffect(() => clearTimer, [clearTimer]);

  return { highlighted, dismiss };
}
