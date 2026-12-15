"use client";

import { useEffect, type RefObject } from "react";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, audio[controls], [tabindex]:not([tabindex="-1"])';

/**
 * Focus management for overlays: moves focus in on open, optionally traps Tab inside
 * (modal), closes on Escape and returns focus to the opener on close.
 */
export function useDialogFocus(
  open: boolean,
  container: RefObject<HTMLElement | null>,
  onClose: () => void,
  opts: { modal: boolean; initialFocus?: RefObject<HTMLElement | null>; returnFocus?: RefObject<HTMLElement | null> },
) {
  const { modal, initialFocus, returnFocus } = opts;
  useEffect(() => {
    if (!open) return;
    const previouslyFocused = (returnFocus?.current ?? document.activeElement) as HTMLElement | null;
    const el = container.current;
    (initialFocus?.current ?? el?.querySelector<HTMLElement>(FOCUSABLE) ?? el)?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        return;
      }
      if (!modal || e.key !== "Tab" || !el) return;
      const items = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((n) => n.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previouslyFocused?.focus?.();
    };
  }, [open, container, onClose, modal, initialFocus, returnFocus]);
}
