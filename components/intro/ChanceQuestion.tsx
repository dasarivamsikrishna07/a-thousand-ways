"use client";

import { useEffect, useRef, useState } from "react";
import { createRng } from "@/lib/animation/random";
import { noButtonStage, type IntroContent } from "@/lib/intro";
import { HeartBurst } from "./HeartBurst";

interface Props {
  content: IntroContent["chance"];
  reducedMotion: boolean;
  onYes: () => void;
  answered: boolean;
}

/**
 * The yes/no question — Yes, or a "No" that runs away from the visitor's finger,
 * pleads a little more each time, and finally gives in and becomes a second "Yes".
 * Keyboard/screen-reader users (and reduced motion) get the same pleas without the chase.
 */
export function ChanceQuestion({ content, reducedMotion, onYes, answered }: Props) {
  const [attempts, setAttempts] = useState(0);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const arena = useRef<HTMLDivElement>(null);
  const noRef = useRef<HTMLButtonElement>(null);
  const yesRef = useRef<HTMLButtonElement>(null);
  const rng = useRef(createRng(20260214));
  const lastDodge = useRef(0);
  const stage = noButtonStage(attempts, content.noPleas);

  const plead = () => setAttempts((a) => a + 1);

  /** Moves "No" somewhere else inside the arena, away from "Yes" and from where it was. */
  const dodge = () => {
    const now = performance.now();
    if (stage.convinced || now - lastDodge.current < 220) return;
    lastDodge.current = now;
    plead();
    if (reducedMotion) return;
    const a = arena.current?.getBoundingClientRect();
    const n = noRef.current?.getBoundingClientRect();
    const y = yesRef.current?.getBoundingClientRect();
    if (!a || !n) return;
    const maxX = Math.max(0, a.width - n.width);
    const maxY = Math.max(0, a.height - n.height);
    let best = { x: 0, y: 0 };
    for (let i = 0; i < 12; i++) {
      const cand = { x: rng.current() * maxX, y: rng.current() * maxY };
      best = cand;
      const left = a.left + cand.x, top = a.top + cand.y;
      const overlapsYes = y && left < y.right + 8 && left + n.width > y.left - 8 && top < y.bottom + 8 && top + n.height > y.top - 8;
      const tooClose = Math.hypot(left - n.left, top - n.top) < 70;
      if (!overlapsYes && !tooClose) break;
    }
    setPos(best);
  };

  // Once convinced, bring the button back to a calm spot.
  useEffect(() => {
    if (stage.convinced) setPos(null); // eslint-disable-line react-hooks/set-state-in-effect -- reacting to the last plea
  }, [stage.convinced]);

  if (answered) {
    return (
      <div className="chance-thanks" role="status">
        <HeartBurst />
        <p>{content.thanks}</p>
      </div>
    );
  }

  return (
    <div className="chance">
      <p className="chance__question">{content.question}</p>
      <p className="chance__plea" role="status" aria-live="polite">{stage.plea ?? " "}</p>
      <div ref={arena} className="chance__arena">
        <button
          ref={yesRef}
          type="button"
          className="chance__btn chance__btn--yes"
          style={{ transform: `scale(${stage.yesScale})` }}
          onClick={(e) => { e.stopPropagation(); onYes(); }}
        >
          {content.yes}
        </button>
        <button
          ref={noRef}
          type="button"
          className={`chance__btn ${stage.convinced ? "chance__btn--yes" : "chance__btn--no"}${pos ? " is-running" : ""}`}
          style={pos ? { left: pos.x, top: pos.y, transform: `scale(${stage.noScale})` } : { transform: stage.convinced ? undefined : `scale(${stage.noScale})` }}
          onPointerEnter={(e) => { if (e.pointerType === "mouse") dodge(); }}
          onPointerDown={(e) => {
            if (stage.convinced || e.pointerType === "mouse") return;
            e.preventDefault(); // a finger never gets to "click" No
            dodge();
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (stage.convinced) onYes();
            // A touch that just made it run away also fires a click; don't count it twice.
            else if (performance.now() - lastDodge.current > 500) plead(); // keyboard / assistive tech
          }}
        >
          {stage.convinced ? content.noGivesIn : content.no}
        </button>
      </div>
    </div>
  );
}
