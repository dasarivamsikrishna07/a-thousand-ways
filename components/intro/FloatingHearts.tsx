import { useMemo } from "react";
import { createRng } from "@/lib/animation/random";

const GLYPHS = ["💗", "💖", "💕", "💞", "💓", "🩷", "💘", "✨"];

/**
 * Decorative hearts drifting up the screen. Pure CSS animation (transform/opacity only);
 * positions are seeded so the layout is stable across renders and in screenshots.
 */
export function FloatingHearts({ count = 28, seed = 1 }: { count?: number; seed?: number }) {
  const hearts = useMemo(() => {
    const rng = createRng(seed);
    return Array.from({ length: count }, (_, i) => ({
      glyph: GLYPHS[Math.floor(rng() * GLYPHS.length)],
      left: rng() * 100,
      top: 4 + rng() * 88, // resting spot when motion is reduced
      size: 14 + rng() * 26,
      duration: 9 + rng() * 10,
      delay: -rng() * 18, // negative: hearts are already mid-flight on first paint
      sway: (rng() - 0.5) * 60,
      opacity: 0.35 + rng() * 0.5,
      key: i,
    }));
  }, [count, seed]);

  return (
    <div className="floating-hearts" aria-hidden="true">
      {hearts.map((h) => (
        <span
          key={h.key}
          className="floating-hearts__heart"
          style={{
            left: `${h.left}%`,
            fontSize: `${h.size}px`,
            animationDuration: `${h.duration}s`,
            animationDelay: `${h.delay}s`,
            opacity: h.opacity,
            ["--sway" as string]: `${h.sway}px`,
            ["--rest-y" as string]: `${h.top}%`,
          }}
        >
          {h.glyph}
        </span>
      ))}
    </div>
  );
}
