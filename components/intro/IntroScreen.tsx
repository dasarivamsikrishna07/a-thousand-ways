"use client";

import { forwardRef, type ReactNode } from "react";

interface Props {
  step: string;
  emoji: string;
  title: string;
  lines: string[];
  /** Call-to-action label; omit when the screen needs an answer instead (one chance). */
  cta?: string;
  onContinue?: () => void;
  children?: ReactNode;
}

/**
 * One full-screen card of the story. Lines fade in one after another; tapping anywhere
 * (or the button, or Enter/Space on it) continues.
 */
export const IntroScreen = forwardRef<HTMLHeadingElement, Props>(function IntroScreen(
  { step, emoji, title, lines, cta, onContinue, children },
  headingRef,
) {
  const stagger = (i: number) => ({ animationDelay: `${0.35 + i * 0.45}s` });
  return (
    <section
      className={`intro-screen intro-screen--${step}`}
      aria-labelledby={`intro-title-${step}`}
      onClick={cta ? onContinue : undefined}
    >
      <div className="intro-card">
        <p className="intro-card__emoji" aria-hidden="true">{emoji}</p>
        <h1 id={`intro-title-${step}`} ref={headingRef} tabIndex={-1} className="intro-card__title">
          {title}
        </h1>
        {lines.map((line, i) => (
          <p key={i} className="intro-card__line" style={stagger(i)}>{line}</p>
        ))}
        {children && <div className="intro-card__extra" style={stagger(lines.length)}>{children}</div>}
      </div>
      {cta && (
        <button
          type="button"
          className="intro-cta"
          style={stagger(lines.length + 1)}
          onClick={(e) => {
            e.stopPropagation();
            onContinue?.();
          }}
        >
          {cta}
        </button>
      )}
    </section>
  );
});
