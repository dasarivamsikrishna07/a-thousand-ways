"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { greetingFor, nextStep, type IntroContent, type IntroStep } from "@/lib/intro";
import { ChanceQuestion } from "./ChanceQuestion";
import { FloatingHearts } from "./FloatingHearts";
import { HeartBurst } from "./HeartBurst";
import { IntroScreen } from "./IntroScreen";

interface Props {
  content: IntroContent;
  /** Current screen; owned by the parent so it can live in the URL (refresh / Back). */
  step: IntroStep;
  onNext: (step: IntroStep) => void;
  onBack: () => void;
  reducedMotion: boolean;
  lowPower: boolean;
}

const VISIBLE_STEPS: IntroStep[] = ["greeting", "note", "chance", "teaser"];
const THANKS_MS = 2600;
const LEAVE_MS = 1100;

/** The pink story before the heart: greeting → note → question → surprise teaser. */
export function IntroSequence({ content, step, onNext, onBack, reducedMotion, lowPower }: Props) {
  const [greeting, setGreeting] = useState(() => greetingFor(8)); // server default: morning
  const [answered, setAnswered] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const nextRef = useRef(onNext);
  useEffect(() => {
    nextRef.current = onNext;
  });

  // The visitor's local clock decides the greeting (the server can't know their time zone).
  useEffect(() => {
    setGreeting(greetingFor(new Date().getHours())); // eslint-disable-line react-hooks/set-state-in-effect -- client clock
  }, []);

  // Each new screen takes focus so screen readers announce it and Tab starts there.
  // Coming back to the question asks it afresh.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    if (step !== "chance") setAnswered(false); // eslint-disable-line react-hooks/set-state-in-effect -- reset on leaving the question
  }, [step]);

  const finish = useCallback(() => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(() => nextRef.current("done"), reducedMotion ? 150 : LEAVE_MS);
  }, [leaving, reducedMotion]);

  const advance = useCallback(() => {
    const next = nextStep(step);
    if (next === "done") finish();
    else onNext(next);
  }, [step, finish, onNext]);

  // After "yes", celebrate for a moment, then move on by itself.
  useEffect(() => {
    if (!answered || step !== "chance") return;
    const t = window.setTimeout(() => nextRef.current("teaser"), THANKS_MS);
    return () => window.clearTimeout(t);
  }, [answered, step]);

  const greetingTitle = `${greeting.text} ${content.greeting.name} ${greeting.emoji}${content.greeting.emoji}`;
  const stepIndex = VISIBLE_STEPS.indexOf(step);

  return (
    <div className={`intro intro--${step}${leaving ? " intro--leaving" : ""}`}>
      <div className="intro__bg" aria-hidden="true">
        {VISIBLE_STEPS.map((s) => (
          <div key={s} className={`intro__bg-layer intro__bg-layer--${s}${s === step ? " is-on" : ""}`} />
        ))}
      </div>
      <FloatingHearts count={lowPower ? 14 : 28} seed={stepIndex + 3} />

      <div key={step} className="intro__stage">
        {step === "greeting" && (
          <IntroScreen ref={heading} step="greeting" emoji="💌" title={greetingTitle}
            lines={content.greeting.lines} cta={content.greeting.cta} onContinue={advance} />
        )}
        {step === "note" && (
          <IntroScreen ref={heading} step="note" emoji={content.note.emoji} title={content.note.title}
            lines={content.note.lines} cta={content.note.cta} onContinue={advance} />
        )}
        {step === "chance" && (
          <IntroScreen ref={heading} step="chance" emoji={content.chance.emoji} title={content.chance.title}
            lines={answered ? [] : content.chance.lines} onContinue={answered ? advance : undefined}
            cta={answered ? "Tap to continue 💕" : undefined}>
            <ChanceQuestion content={content.chance} reducedMotion={reducedMotion} answered={answered}
              onYes={() => setAnswered(true)} />
          </IntroScreen>
        )}
        {step === "teaser" && (
          <IntroScreen ref={heading} step="teaser" emoji={content.teaser.emoji} title={content.teaser.title}
            lines={content.teaser.lines} cta={content.teaser.cta} onContinue={finish} />
        )}
      </div>

      {leaving && <HeartBurst count={24} />}

      {step !== "greeting" && !leaving && (
        <button type="button" className="intro__back" onClick={onBack} aria-label="Go back to the previous page">
          ‹ Back
        </button>
      )}

      <div className="intro__dots" role="img" aria-label={`Part ${stepIndex + 1} of ${VISIBLE_STEPS.length}`}>
        {VISIBLE_STEPS.map((s, i) => (
          <span key={s} className={i <= stepIndex ? "is-on" : ""} />
        ))}
      </div>
    </div>
  );
}
