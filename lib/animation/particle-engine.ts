import { fitHeart, HeartMask, unitHeart, type FitInsets, type UnitHeart } from "./heart-mask";
import { createRng } from "./random";
import { layoutHeart } from "./text-layout";
import type { EngineEvents, EnginePhrase, EngineSettings, HeartFrame, Phase, Slot } from "./types";

/** Base phase durations in ms at speed 1. */
export const TIMING = {
  scattered: 2600,
  assembleTravel: 2600,
  assembleStagger: 1800,
  heartbeat: 7000,
  morph: 3600,
  morphWave: 1500,
  fade: 900,
  beatPeriod: 1300,
  /** Every Nth morph re-lays-out the whole heart so density never degrades. */
  fullRelayoutEvery: 4,
  /** Reduced motion: how long the heart rests between gentle cross-fades. */
  reducedHold: 12000,
} as const;

const TIER_ALPHA = [1, 0.96, 0.9, 0.82, 0.72, 0.62];

export interface Particle {
  phraseIndex: number;
  slot: Slot;
  x: number;
  y: number;
  /** Multiplier on slot.size. */
  scale: number;
  alpha: number;
  seed: number;
  /** Removed once its fade-out tween ends. */
  dying: boolean;
  // tween state
  fromX: number; fromY: number; fromScale: number; fromAlpha: number;
  toX: number; toY: number; toScale: number; toAlpha: number;
  start: number; dur: number;
  /** Sideways arc during travel, as a fraction of the travel distance. */
  arc: number;
  // scatter drift
  sx: number; sy: number; vx: number; vy: number;
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);

/** Double "lub-dub" bump in [0, 1] over one beat period. */
export function heartbeatCurve(phase: number): number {
  const bump = (c: number, w: number) => Math.exp(-(((phase - c) / w) ** 2));
  return Math.min(1, bump(0.12, 0.06) + 0.6 * bump(0.32, 0.07));
}

export const DEFAULT_SETTINGS: EngineSettings = {
  speed: 1,
  density: "medium",
  scale: 1,
  palette: "blush",
  reducedMotion: false,
};

/**
 * Owns all animation state. Has no DOM dependencies: text measurement is injected,
 * time is advanced by `update(dt)`, and drawing lives in renderer.ts.
 */
export class ParticleEngine {
  phase: Phase = "scattered";
  particles: Particle[] = [];
  slots: Slot[] = [];
  mask: HeartMask | null = null;
  settings: EngineSettings = { ...DEFAULT_SETTINGS };
  /** Engine clock in ms, advanced by dt * speed. */
  time = 0;
  /** Bumped whenever the particle list changes so the renderer can re-sort. */
  version = 0;
  highlighted: number | null = null;

  private phrases: EnginePhrase[] = [];
  private unitWidths: number[] = [];
  private featured: number[] = [];
  private viewW = 0;
  private viewH = 0;
  private insets: FitInsets = { top: 0, bottom: 0, side: 0 };
  private unit: UnitHeart = unitHeart();
  private phaseStart = 0;
  private phaseEnd = 0;
  private morphCount = 0;
  private seed = 1;
  /** Row structure of the current layout; morphs keep it so refills land on the same lines. */
  private structureSeed = 1;
  private assembledFired = false;
  private rng = createRng(1);

  constructor(private events: EngineEvents = {}) {}

  get ready() {
    return this.mask !== null && this.phrases.length > 0;
  }

  get frame(): HeartFrame | null {
    return this.mask?.frame ?? null;
  }

  setPhrases(phrases: EnginePhrase[], unitWidths: number[], featuredIds: string[] = []) {
    this.phrases = phrases;
    this.unitWidths = unitWidths;
    this.featured = featuredIds.map((id) => phrases.findIndex((p) => p.id === id)).filter((i) => i >= 0);
    this.relayout(true);
  }

  setViewport(w: number, h: number, insets: FitInsets) {
    if (w === this.viewW && h === this.viewH && JSON.stringify(insets) === JSON.stringify(this.insets)) return;
    this.viewW = w;
    this.viewH = h;
    this.insets = insets;
    this.relayout(false);
  }

  setSettings(next: Partial<EngineSettings>) {
    const prev = this.settings;
    this.settings = { ...prev, ...next };
    if (next.density !== undefined && next.density !== prev.density) this.relayout(false);
    else if (next.scale !== undefined && next.scale !== prev.scale) this.relayout(false);
    if (next.reducedMotion !== undefined && next.reducedMotion !== prev.reducedMotion && this.ready) this.restart();
  }

  /** Begins (or restarts) the sequence from SCATTERED; reduced motion goes straight to the heart. */
  restart() {
    this.seed = (this.seed * 7919 + 17) % 100000;
    this.rng = createRng(this.seed);
    this.assembledFired = false;
    this.morphCount = 0;
    this.buildMask();
    if (!this.mask) return;
    this.structureSeed = this.seed;
    this.slots = this.layout(this.seed);
    this.particles = this.slots.map((s) => this.newParticle(s));
    this.version++;
    if (this.settings.reducedMotion) {
      for (const p of this.particles) this.snap(p, p.slot.x, p.slot.y, 1, TIER_ALPHA[p.slot.tier]);
      this.enter("heartbeat", TIMING.reducedHold);
      this.fireAssembled();
    } else {
      this.enter("scattered", TIMING.scattered);
    }
  }

  /** Advances the simulation. Returns ms until the next frame is needed (0 = every frame). */
  update(dtMs: number): number {
    if (!this.ready) return 1000;
    // Clamp stalls so tweens never jump, but loosely enough that a slow device (4+ fps) still
    // runs in real time. A sleeping reduced-motion scene needs the real gap.
    const dt = (this.settings.reducedMotion ? dtMs : Math.min(dtMs, 250)) * this.settings.speed;
    this.time += dt;
    const now = this.time;

    let tweening = false;
    const survivors: Particle[] = [];
    for (const p of this.particles) {
      if (this.phase === "scattered") {
        this.drift(p, now);
      } else {
        const k = p.dur <= 0 ? 1 : clamp01((now - p.start) / p.dur);
        if (k < 1) tweening = true;
        const e = easeInOutCubic(k);
        const dx = p.toX - p.fromX, dy = p.toY - p.fromY;
        const bend = Math.sin(Math.PI * e) * p.arc;
        p.x = p.fromX + dx * e - dy * bend;
        p.y = p.fromY + dy * e + dx * bend;
        p.scale = p.fromScale + (p.toScale - p.fromScale) * e;
        p.alpha = p.fromAlpha + (p.toAlpha - p.fromAlpha) * e;
        if (p.dying && k >= 1) continue;
      }
      survivors.push(p);
    }
    if (survivors.length !== this.particles.length) {
      this.particles = survivors;
      this.version++;
    }

    if (now >= this.phaseEnd) this.advance();

    if (this.settings.reducedMotion) {
      // Static heart: no frames needed until the next cross-fade.
      if (tweening) return 0;
      return Math.max(16, (this.phaseEnd - this.time) / this.settings.speed);
    }
    return 0;
  }

  /** Global pulse scale applied around the heart centre. */
  pulseScale(): number {
    return 1 + 0.022 * this.beat() * this.settle();
  }

  /** 0..1 heartbeat intensity right now (0 when reduced motion or not yet assembled). */
  beat(): number {
    if (this.settings.reducedMotion || this.phase === "scattered" || this.phase === "assembling") return 0;
    return heartbeatCurve((this.time % TIMING.beatPeriod) / TIMING.beatPeriod);
  }

  /** Small local float for a settled particle, in px. */
  wobble(p: Particle): { x: number; y: number } {
    if (this.settings.reducedMotion) return { x: 0, y: 0 };
    const s = this.settle();
    if (s === 0) return { x: 0, y: 0 };
    const amp = Math.min(1.6, p.slot.size * 0.06) * s;
    const t = this.time / 1000;
    return { x: Math.sin(t * 0.9 + p.seed * 6.28) * amp, y: Math.cos(t * 0.7 + p.seed * 9.1) * amp };
  }

  /** Returns the phrase index under a point (CSS px), preferring larger text. */
  hitTest(x: number, y: number): number | null {
    let best: Particle | null = null;
    const ps = this.pulseScale();
    const f = this.frame;
    for (const p of this.particles) {
      if (p.dying || p.alpha < 0.3) continue;
      let px = p.x, py = p.y;
      if (f) { px = f.cx + (p.x - f.cx) * ps; py = f.cy + (p.y - f.cy) * ps; }
      const w = (p.slot.w * p.scale) / 2 + 4, h = (p.slot.h * p.scale) / 2 + 4;
      if (Math.abs(x - px) <= w && Math.abs(y - py) <= h && (!best || p.slot.size > best.slot.size)) best = p;
    }
    return best ? best.phraseIndex : null;
  }

  setHighlight(phraseIndex: number | null) {
    this.highlighted = phraseIndex;
  }

  phrase(i: number): EnginePhrase | undefined {
    return this.phrases[i];
  }

  /** Distinct phrases currently visible in the heart. */
  visiblePhraseCount(): number {
    return new Set(this.particles.filter((p) => !p.dying).map((p) => p.phraseIndex)).size;
  }

  // ---------------------------------------------------------------------------

  private settle(): number {
    if (this.phase === "heartbeat") return clamp01((this.time - this.phaseStart) / 1200);
    if (this.phase === "morphing") return 1;
    return 0;
  }

  private enter(phase: Phase, duration: number) {
    this.phase = phase;
    this.phaseStart = this.time;
    this.phaseEnd = this.time + duration;
    this.events.onPhaseChange?.(phase);
  }

  private fireAssembled() {
    if (this.assembledFired) return;
    this.assembledFired = true;
    this.events.onAssembled?.();
  }

  private advance() {
    switch (this.phase) {
      case "scattered":
        this.beginAssembly();
        break;
      case "assembling":
        this.enter("heartbeat", TIMING.heartbeat);
        this.fireAssembled();
        break;
      case "heartbeat":
        this.beginMorph();
        break;
      case "morphing":
        this.enter("heartbeat", this.settings.reducedMotion ? TIMING.reducedHold : TIMING.heartbeat);
        break;
    }
  }

  private beginAssembly() {
    const f = this.frame!;
    const maxD = Math.hypot(f.width / 2, f.height / 2);
    for (const p of this.particles) {
      // Centre first, rippling outwards, with a little randomness so it never looks mechanical.
      const d = Math.hypot(p.slot.x - f.cx, p.slot.y - f.cy) / maxD;
      const delay = (d * 0.75 + this.rng() * 0.25) * TIMING.assembleStagger;
      this.tween(p, p.slot.x, p.slot.y, 1, TIER_ALPHA[p.slot.tier], delay, TIMING.assembleTravel * (0.8 + this.rng() * 0.4));
      p.arc = (this.rng() - 0.5) * 0.5;
    }
    this.enter("assembling", TIMING.assembleStagger + TIMING.assembleTravel * 1.2);
  }

  private beginMorph() {
    this.morphCount++;
    const reduced = this.settings.reducedMotion;
    let nextSlots: Slot[];
    if (this.morphCount % TIMING.fullRelayoutEvery === 0) {
      this.structureSeed = this.seed + this.morphCount * 101;
      nextSlots = this.layout(this.structureSeed);
    } else {
      // Replace the phrases in one wedge of the heart; the rest stay put.
      const f = this.frame!;
      const start = (this.morphCount * 2.399963) % (Math.PI * 2); // golden angle steps
      const width = Math.PI * 0.62;
      const inWedge = (s: Slot) => {
        const a = (Math.atan2(s.y - f.cy, s.x - f.cx) - start + Math.PI * 4) % (Math.PI * 2);
        return a < width && s.tier > 0;
      };
      const keep = this.slots.filter((s) => !inWedge(s));
      const avoid = new Set(this.slots.map((s) => s.phraseIndex));
      nextSlots = this.layout(this.seed + this.morphCount * 101, keep, avoid);
    }
    this.transitionTo(nextSlots, reduced ? 0 : TIMING.morphWave, reduced);
    this.enter("morphing", TIMING.morph);
  }

  /**
   * Moves from the current slots to `next`: phrases present in both glide to their new
   * slot, the rest cross-fade. A diagonal wave staggers the change across the heart.
   */
  private transitionTo(next: Slot[], wave: number, fadeOnly: boolean) {
    const f = this.frame!;
    const live = new Map<number, Particle[]>();
    for (const p of this.particles) {
      if (p.dying) continue;
      const list = live.get(p.phraseIndex);
      if (list) list.push(p);
      else live.set(p.phraseIndex, [p]);
    }
    const waveDelay = (s: Slot) =>
      wave * clamp01(((s.x - (f.cx - f.width / 2)) / f.width) * 0.6 + ((s.y - (f.cy - f.height / 2)) / f.height) * 0.4);
    const sameSpot = (p: Particle, s: Slot) => p.slot.x === s.x && p.slot.y === s.y && p.slot.size === s.size;

    const result: Particle[] = [];
    for (const s of next) {
      const list = live.get(s.phraseIndex);
      // Reduced motion never moves text: only an unmoved phrase can be reused.
      const idx = list ? list.findIndex((p) => !fadeOnly || sameSpot(p, s)) : -1;
      if (list && idx >= 0) {
        const [existing] = list.splice(idx, 1);
        const moved = !sameSpot(existing, s);
        existing.slot = s;
        if (moved) this.tween(existing, s.x, s.y, 1, TIER_ALPHA[s.tier], waveDelay(s), TIMING.fade * 1.6);
        result.push(existing);
      } else {
        const p = this.newParticle(s);
        const delay = waveDelay(s) + TIMING.fade * 0.55;
        const rise = fadeOnly ? 0 : s.size * 0.8;
        this.snap(p, s.x, s.y + rise, fadeOnly ? 1 : 0.7, 0);
        this.tween(p, s.x, s.y, 1, TIER_ALPHA[s.tier], delay, TIMING.fade * (fadeOnly ? 2 : 1.3));
        result.push(p);
      }
    }
    for (const p of [...live.values()].flat()) {
      p.dying = true;
      const delay = waveDelay(p.slot);
      const rise = fadeOnly ? 0 : -p.slot.size * 0.8;
      this.tween(p, p.x, p.y + rise, fadeOnly ? 1 : 0.8, 0, delay, TIMING.fade * (fadeOnly ? 2 : 1));
      result.push(p);
    }
    this.slots = next;
    this.particles = result;
    this.version++;
  }

  private buildMask() {
    if (this.viewW <= 0 || this.viewH <= 0) {
      this.mask = null;
      return;
    }
    // On tall phone screens, let the heart grow a little taller than the natural curve.
    const availW = this.viewW - this.insets.side * 2;
    const availH = this.viewH - this.insets.top - this.insets.bottom;
    const stretch = Math.min(1.22, Math.max(1, (availH / availW) * this.unit.aspect * 0.75));
    const frame = fitHeart(this.viewW, this.viewH, this.settings.scale, this.insets, this.unit.aspect, stretch);
    this.mask = new HeartMask(frame, this.unit);
  }

  private layout(seed: number, keep?: Slot[], avoid?: Set<number>): Slot[] {
    return layoutHeart({
      mask: this.mask!,
      phrases: this.phrases,
      unitWidths: this.unitWidths,
      density: this.settings.density,
      seed,
      structureSeed: this.structureSeed,
      featured: keep ? undefined : this.featured,
      keep,
      avoid,
    });
  }

  /** Recompute geometry after a resize or setting change, transitioning smoothly when possible. */
  private relayout(fresh: boolean) {
    const hadParticles = this.particles.length > 0;
    this.buildMask();
    if (!this.ready) return;
    if (fresh || !hadParticles || this.phase === "scattered") {
      this.restart();
      return;
    }
    const next = this.layout(this.structureSeed);
    this.transitionTo(next, 0, this.settings.reducedMotion);
    if (this.phase === "assembling") this.phaseEnd = this.time + TIMING.fade * 2;
  }

  private newParticle(slot: Slot): Particle {
    const r = this.rng;
    const w = this.viewW, h = this.viewH;
    const sx = r() * w, sy = r() * h;
    return {
      phraseIndex: slot.phraseIndex,
      slot,
      x: sx, y: sy, scale: 0.75, alpha: 0, seed: r(), dying: false,
      fromX: sx, fromY: sy, fromScale: 0.75, fromAlpha: 0,
      toX: sx, toY: sy, toScale: 0.75, toAlpha: 0,
      start: this.time, dur: 0, arc: 0,
      sx, sy,
      vx: (r() - 0.5) * 36, vy: (r() - 0.5) * 24 - 6,
    };
  }

  /** Organic drift while scattered: slow velocity plus two incommensurate sine sways. */
  private drift(p: Particle, now: number) {
    const t = (now - this.phaseStart) / 1000;
    p.x = p.sx + p.vx * t + Math.sin(t * 0.8 + p.seed * 12) * 14;
    p.y = p.sy + p.vy * t + Math.cos(t * 0.6 + p.seed * 7) * 10;
    p.alpha = Math.min(1, t / 1.4) * 0.5;
    p.scale = 0.75;
  }

  private tween(p: Particle, x: number, y: number, scale: number, alpha: number, delay: number, dur: number) {
    p.fromX = p.x; p.fromY = p.y; p.fromScale = p.scale; p.fromAlpha = p.alpha;
    p.toX = x; p.toY = y; p.toScale = scale; p.toAlpha = alpha;
    p.start = this.time + delay;
    p.dur = dur;
  }

  private snap(p: Particle, x: number, y: number, scale: number, alpha: number) {
    p.x = p.fromX = p.toX = x;
    p.y = p.fromY = p.toY = y;
    p.scale = p.fromScale = p.toScale = scale;
    p.alpha = p.fromAlpha = p.toAlpha = alpha;
    p.dur = 0;
  }
}
