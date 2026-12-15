import type { HeartMask } from "./heart-mask";
import { createRng, shuffle } from "./random";
import type { Density, EnginePhrase, Rect, Slot } from "./types";

/**
 * Typographic heart layout.
 *
 * The heart is cut into horizontal text lines. Each line is filled left-to-right with
 * phrases and then justified, so the line ends trace the heart's outline — that is what
 * makes the silhouette crisp. "Accent" rows carry one large phrase with stacked lines of
 * small text beside it, giving the eye a few readable anchors.
 *
 * Row structure depends only on `structureSeed`, so a partial re-fill (morph) can keep
 * some slots and pour new phrases into exactly the gaps left on the same lines.
 */

/** Accent sizes as a fraction of heart width, with how many of each the heart may hold. */
const ACCENTS: Array<{ size: number; quota: number }> = [
  { size: 0.075, quota: 3 },
  { size: 0.054, quota: 6 },
  { size: 0.04, quota: 10 },
];
/** Filler text size as a fraction of heart width (before density/viewport scaling). */
const FILLER = 0.03;

export const DENSITY_PROFILE: Record<Density, { sizeFactor: number; maxSlots: number }> = {
  low: { sizeFactor: 1.3, maxSlots: 160 },
  medium: { sizeFactor: 1, maxSlots: 260 },
  high: { sizeFactor: 0.8, maxSlots: 380 },
};

/** Text below this size is unreadable on any screen. */
export const MIN_FONT_PX = 7;

/** Larger hearts (desktop) use proportionally smaller filler text, so they hold more phrases. */
function viewportFactor(heartWidth: number) {
  return Math.min(1, Math.pow(420 / heartWidth, 0.45));
}

export function fillerSize(heartWidth: number, density: Density): number {
  return Math.max(MIN_FONT_PX, FILLER * heartWidth * DENSITY_PROFILE[density].sizeFactor * viewportFactor(heartWidth));
}

export function accentSize(tier: number, heartWidth: number): number {
  return ACCENTS[tier].size * heartWidth;
}

export interface LayoutOptions {
  mask: HeartMask;
  phrases: EnginePhrase[];
  /** Width of phrase i at a font size of 1px (measure once at a large size and divide). */
  unitWidths: number[];
  density: Density;
  /** Chooses which phrases go where. */
  seed: number;
  /** Chooses the row structure; defaults to `seed`. Keep it fixed to re-fill gaps in place. */
  structureSeed?: number;
  /** Phrase indices placed first, as large accents (e.g. personally meaningful languages). */
  featured?: number[];
  /** Slots that must stay where they are. */
  keep?: Slot[];
  /** Phrase indices that should not be used unless everything else is exhausted. */
  avoid?: Set<number>;
  maxSlots?: number;
}

/** Uniform-grid spatial hash for fast rectangle overlap tests. */
export class SpatialGrid {
  private cells = new Map<number, Rect[]>();
  constructor(private cell: number) {}

  private key(cx: number, cy: number) {
    return (cx + 1024) * 4096 + (cy + 1024);
  }

  private range(r: Rect) {
    return [Math.floor(r.x / this.cell), Math.floor((r.x + r.w) / this.cell), Math.floor(r.y / this.cell), Math.floor((r.y + r.h) / this.cell)];
  }

  insert(r: Rect) {
    const [x0, x1, y0, y1] = this.range(r);
    for (let cx = x0; cx <= x1; cx++)
      for (let cy = y0; cy <= y1; cy++) {
        const k = this.key(cx, cy);
        const list = this.cells.get(k);
        if (list) list.push(r);
        else this.cells.set(k, [r]);
      }
  }

  /** All stored rectangles overlapping `r` (deduplicated). */
  query(r: Rect): Rect[] {
    const [x0, x1, y0, y1] = this.range(r);
    const out = new Set<Rect>();
    for (let cx = x0; cx <= x1; cx++)
      for (let cy = y0; cy <= y1; cy++) {
        for (const o of this.cells.get(this.key(cx, cy)) ?? []) {
          if (r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y) out.add(o);
        }
      }
    return [...out];
  }

  collides(r: Rect): boolean {
    return this.query(r).length > 0;
  }
}

type Interval = [number, number];

/** Horizontal intervals where a band [top, bottom] lies fully inside the heart. */
export function bandIntervals(mask: HeartMask, top: number, bottom: number, pad: number): Interval[] {
  const rows = [top, (top + bottom) / 2, bottom];
  let acc: Interval[] = mask.spansAt(rows[0]).map(([a, b]) => [a + pad, b - pad]);
  for (const y of rows.slice(1)) {
    const next: Interval[] = [];
    for (const [a, b] of acc)
      for (const [c, d] of mask.spansAt(y)) {
        const lo = Math.max(a, c + pad), hi = Math.min(b, d - pad);
        if (hi > lo) next.push([lo, hi]);
      }
    acc = next;
  }
  return acc.filter(([a, b]) => b - a > 1);
}

/** Removes occupied rectangles from intervals. */
function subtract(intervals: Interval[], blocks: Rect[], gap: number): Interval[] {
  let acc = intervals;
  for (const r of blocks) {
    const lo = r.x - gap, hi = r.x + r.w + gap;
    const next: Interval[] = [];
    for (const [a, b] of acc) {
      if (hi <= a || lo >= b) next.push([a, b]);
      else {
        if (lo > a) next.push([a, lo]);
        if (hi < b) next.push([hi, b]);
      }
    }
    acc = next;
  }
  return acc;
}

interface Line {
  top: number;
  bottom: number;
  /** Font size for text on this line. */
  size: number;
  tier: number;
  intervals: Interval[];
}

const slotRect = (s: Slot): Rect => ({ x: s.x - s.w / 2, y: s.y - s.h / 2, w: s.w, h: s.h });

export function layoutHeart(opts: LayoutOptions): Slot[] {
  const { mask, phrases, unitWidths, density, seed } = opts;
  const maxSlots = Math.min(opts.maxSlots ?? Infinity, DENSITY_PROFILE[density].maxSlots);
  const structure = createRng(opts.structureSeed ?? seed);
  const pick = createRng(seed * 31 + 7);
  const b = mask.bounds;
  const W = b.w;
  const fSize = fillerSize(W, density);
  const fLine = fSize * 1.32;
  const pad = fSize * 0.15;

  const slots: Slot[] = [];
  const grid = new SpatialGrid(Math.max(12, W / 20));
  const used = new Set<number>();
  for (const s of opts.keep ?? []) {
    slots.push(s);
    grid.insert(slotRect(s));
    used.add(s.phraseIndex);
  }
  if (phrases.length === 0) return slots;

  // Phrase queue: fresh first, avoided next; refilled with repeats only when exhausted.
  const avoid = opts.avoid ?? new Set<number>();
  const order = shuffle(phrases.map((_, i) => i), pick);
  let queue = [...order.filter((i) => !used.has(i) && !avoid.has(i)), ...order.filter((i) => !used.has(i) && avoid.has(i))];
  const featured = (opts.keep ? [] : opts.featured ?? []).filter((i) => phrases[i]);
  queue = queue.filter((i) => !featured.includes(i));
  let cursor = 0;
  const refill = () => {
    if (queue.length === 0) queue = shuffle(phrases.map((_, i) => i), pick);
  };
  /** Takes the next queued phrase no wider than `maxW` at `size` (rotating window). */
  const take = (maxW: number, size: number): number | null => {
    refill();
    const tries = Math.min(48, queue.length);
    for (let j = 0; j < tries; j++) {
      const k = (cursor + j) % queue.length;
      if (unitWidths[queue[k]] * size <= maxW) {
        const [pi] = queue.splice(k, 1);
        cursor = queue.length ? cursor % queue.length : 0;
        return pi;
      }
    }
    cursor = (cursor + 7) % Math.max(1, queue.length);
    return null;
  };

  // ---- Build the row structure (depends only on structureSeed). -------------------------
  const lines: Line[] = [];
  const accentLeft = ACCENTS.map((a) => a.quota);
  const accentBlocks: Array<{ line: Line; interval: Interval }> = [];
  let y = b.y + fSize * 0.4;
  while (y < b.y + b.h) {
    const rel = (y - b.y) / b.h;
    const wantAccent = rel > 0.16 && rel < 0.72 && structure() < 0.42;
    const tier = wantAccent ? [0, 1, 2].find((t) => accentLeft[t] > 0 && structure() < (t === 2 ? 1 : 0.45)) ?? -1 : -1;
    if (tier >= 0) {
      const size = accentSize(tier, W);
      const H = size * 1.18;
      const ivs = bandIntervals(mask, y, y + H, pad);
      const widest = ivs.sort((p, q) => q[1] - q[0] - (p[1] - p[0]))[0];
      if (widest && widest[1] - widest[0] > size * 3) {
        accentLeft[tier]--;
        const line: Line = { top: y, bottom: y + H, size, tier, intervals: [widest] };
        accentBlocks.push({ line, interval: widest });
        // Stack filler lines across the full width of this band; the accent phrase is
        // carved out of them once its position is known.
        const n = Math.max(1, Math.floor(H / fLine));
        for (let i = 0; i < n; i++) {
          const t = y + (H / n) * i, bt = t + H / n;
          lines.push({ top: t, bottom: bt, size: Math.min(fSize, (H / n) / 1.32), tier: 3, intervals: bandIntervals(mask, t, bt, pad) });
        }
        y += H;
        continue;
      }
    }
    lines.push({ top: y, bottom: y + fLine, size: fSize, tier: 3, intervals: bandIntervals(mask, y, y + fLine, pad) });
    y += fLine;
  }

  // ---- Accent phrases (featured first). --------------------------------------------------
  const blocks: Rect[] = [];
  const featuredQueue = [...featured];
  // Featured go to the accent rows closest to the visual centre.
  const centreY = b.y + b.h * 0.42;
  const accentOrder = accentBlocks
    .map((blk, i) => ({ blk, i, d: Math.abs((blk.line.top + blk.line.bottom) / 2 - centreY) + blk.line.tier * b.h * 0.05 }))
    .sort((p, q) => p.d - q.d);
  for (const { blk } of accentOrder) {
    if (slots.length >= maxSlots) break;
    const { line, interval } = blk;
    const avail = interval[1] - interval[0];
    let pi: number | null = null;
    while (featuredQueue.length && pi === null) {
      const f = featuredQueue.shift()!;
      if (!used.has(f) && unitWidths[f] * line.size <= avail) pi = f;
    }
    if (pi === null) pi = take(avail * 0.75, line.size);
    if (pi === null) continue;
    const w = unitWidths[pi] * line.size;
    const h = Math.min(line.size * phrases[pi].lineHeight, line.bottom - line.top);
    // Random horizontal position, biased toward the middle of the band.
    const slack = avail - w;
    const t = 0.5 + (pick() - 0.5) * 0.7;
    const cx = interval[0] + w / 2 + slack * t;
    const cy = (line.top + line.bottom) / 2;
    const rect = { x: cx - w / 2, y: line.top, w, h: line.bottom - line.top };
    if (opts.keep && grid.collides(rect)) continue;
    slots.push({ phraseIndex: pi, x: cx, y: cy, size: line.size, w, h, tier: line.tier });
    used.add(pi);
    blocks.push(rect);
    grid.insert(rect);
  }

  // ---- Filler lines: fill left-to-right, then justify. -----------------------------------
  /** Fills one interval at size `s`; returns how many phrases were placed. */
  const fillInterval = (a: number, z: number, s: number, line: Line): number => {
    const gap = s * 0.42;
    const cy = (line.top + line.bottom) / 2;
    const placed: number[] = [];
    let usedW = 0;
    for (;;) {
      const remaining = z - a - usedW - (placed.length ? gap : 0);
      if (remaining < s * 1.2 || slots.length + placed.length >= maxSlots) break;
      const pi = take(remaining, s);
      if (pi === null) break;
      usedW += unitWidths[pi] * s + (placed.length ? gap : 0);
      placed.push(pi);
    }
    if (placed.length === 0) return 0;
    const leftover = z - a - usedW;
    // Justify, but never stretch gaps beyond ~2.5 em; centre the group otherwise.
    const extraPerGap = placed.length > 1 ? Math.min(leftover / (placed.length - 1), s * 2.5) : 0;
    const groupW = usedW + extraPerGap * (placed.length - 1);
    let x = a + (z - a - groupW) / 2;
    for (const pi of placed) {
      const w = unitWidths[pi] * s;
      const h = Math.min(s * phrases[pi].lineHeight, line.bottom - line.top);
      slots.push({ phraseIndex: pi, x: x + w / 2, y: cy, size: s, w, h, tier: s < line.size ? 4 : line.tier });
      used.add(pi);
      x += w + gap + extraPerGap;
    }
    return placed.length;
  };

  for (const line of lines) {
    if (slots.length >= maxSlots) break;
    const band: Rect = { x: b.x - 1, y: line.top + 0.5, w: W + 2, h: line.bottom - line.top - 1 };
    for (const [a, z] of subtract(line.intervals, grid.query(band), line.size * 0.42)) {
      if (slots.length >= maxSlots) break;
      // Short gaps (beside accents, near the outline) get a smaller size before giving up.
      if (fillInterval(a, z, line.size, line) === 0 && line.size * 0.75 >= MIN_FONT_PX) {
        fillInterval(a, z, line.size * 0.75, line);
      }
    }
  }
  return slots;
}
