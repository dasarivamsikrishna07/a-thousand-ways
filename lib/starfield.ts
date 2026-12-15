import { createRng } from "./animation/random";

export interface Star {
  x: number; // 0..1
  y: number; // 0..1
  r: number; // radius in CSS px
  base: number; // base opacity
  twinkle: number; // twinkle speed (rad/s), 0 = steady
  phase: number;
  warm: boolean;
}

export interface Mote {
  x: number; y: number; vx: number; vy: number; r: number; alpha: number;
}

export interface ShootingStar {
  x: number; y: number; vx: number; vy: number; life: number; age: number;
}

/** Deterministic star population scaled to the viewport area. */
export function createStars(seed: number, w: number, h: number, quality: "low" | "normal"): Star[] {
  const rng = createRng(seed);
  const perMegapixel = quality === "low" ? 140 : 260;
  const count = Math.round(Math.min(420, Math.max(60, ((w * h) / 1_000_000) * perMegapixel)));
  return Array.from({ length: count }, () => {
    const big = rng() < 0.08;
    return {
      x: rng(),
      y: rng(),
      r: big ? 0.9 + rng() * 0.8 : 0.35 + rng() * 0.55,
      base: big ? 0.55 + rng() * 0.35 : 0.18 + rng() * 0.4,
      twinkle: rng() < 0.6 ? 0.4 + rng() * 1.6 : 0,
      phase: rng() * Math.PI * 2,
      warm: rng() < 0.3,
    };
  });
}

export function createMotes(seed: number, quality: "low" | "normal"): Mote[] {
  const rng = createRng(seed + 1);
  return Array.from({ length: quality === "low" ? 8 : 18 }, () => ({
    x: rng(), y: rng(),
    vx: (rng() - 0.5) * 0.004, vy: -0.002 - rng() * 0.004,
    r: 0.8 + rng() * 1.6, alpha: 0.12 + rng() * 0.22,
  }));
}

export function starOpacity(s: Star, tSec: number): number {
  if (s.twinkle === 0) return s.base;
  return s.base * (0.65 + 0.35 * Math.sin(tSec * s.twinkle + s.phase));
}
