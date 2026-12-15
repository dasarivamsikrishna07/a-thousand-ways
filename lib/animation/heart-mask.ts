import type { HeartFrame, Point, Rect } from "./types";

/**
 * The classic parametric heart:
 *   x(t) = 16 sin(t)^3
 *   y(t) = 13 cos(t) - 5 cos(2t) - 2 cos(3t) - cos(4t)
 * with y pointing up.
 */
export function heartPoint(t: number): Point {
  const s = Math.sin(t);
  return {
    x: 16 * s * s * s,
    y: 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t),
  };
}

export interface UnitHeart {
  /** Outline in unit space: x and y in [0, 1], y pointing down. */
  polygon: Point[];
  /** Natural width / height of the curve. */
  aspect: number;
}

/** Samples the curve and normalises it into a unit box (y down, as on screen). */
export function unitHeart(samples = 240): UnitHeart {
  const raw: Point[] = [];
  for (let i = 0; i < samples; i++) raw.push(heartPoint((i / samples) * Math.PI * 2));
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of raw) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const w = maxX - minX;
  const h = maxY - minY;
  return {
    polygon: raw.map((p) => ({ x: (p.x - minX) / w, y: (maxY - p.y) / h })),
    aspect: w / h,
  };
}

export interface FitInsets {
  top: number;
  bottom: number;
  side: number;
}

/**
 * Largest heart that fits the viewport minus insets, multiplied by `scale`.
 * `stretch` > 1 makes the heart slightly taller than the natural curve, which reads
 * better on tall phone screens.
 */
export function fitHeart(
  viewW: number,
  viewH: number,
  scale: number,
  insets: FitInsets,
  aspect: number,
  stretch = 1,
): HeartFrame {
  const availW = Math.max(1, viewW - insets.side * 2);
  const availH = Math.max(1, viewH - insets.top - insets.bottom);
  const a = aspect / stretch;
  const width = Math.min(availW, availH * a) * scale;
  const height = width / a;
  return {
    cx: insets.side + availW / 2,
    cy: insets.top + availH / 2,
    width,
    height,
  };
}

/** Point-in-polygon by ray casting. */
export function pointInPolygon(p: Point, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * The heart outline in screen space, with a per-scanline cache of interior spans so
 * containment tests during layout are cheap.
 */
export class HeartMask {
  readonly polygon: Point[];
  readonly frame: HeartFrame;
  private spanCache = new Map<number, Array<[number, number]>>();

  constructor(frame: HeartFrame, unit: UnitHeart = unitHeart()) {
    this.frame = frame;
    const left = frame.cx - frame.width / 2;
    const top = frame.cy - frame.height / 2;
    this.polygon = unit.polygon.map((p) => ({
      x: left + p.x * frame.width,
      y: top + p.y * frame.height,
    }));
  }

  get bounds(): Rect {
    const { cx, cy, width, height } = this.frame;
    return { x: cx - width / 2, y: cy - height / 2, w: width, h: height };
  }

  contains(x: number, y: number): boolean {
    return pointInPolygon({ x, y }, this.polygon);
  }

  /** Interior x-intervals of the horizontal line at y (rounded to the pixel). */
  spansAt(y: number): Array<[number, number]> {
    const key = Math.round(y);
    const cached = this.spanCache.get(key);
    if (cached) return cached;
    const xs: number[] = [];
    const poly = this.polygon;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i];
      const b = poly[j];
      if (a.y > key !== b.y > key) xs.push(a.x + ((key - a.y) * (b.x - a.x)) / (b.y - a.y));
    }
    xs.sort((m, n) => m - n);
    const spans: Array<[number, number]> = [];
    for (let i = 0; i + 1 < xs.length; i += 2) spans.push([xs[i], xs[i + 1]]);
    this.spanCache.set(key, spans);
    return spans;
  }

  /** True when the whole rectangle (shrunk by `pad` from the outline) is inside the heart. */
  rectInside(r: Rect, pad = 0): boolean {
    const rows = [r.y, r.y + r.h * 0.5, r.y + r.h];
    for (const y of rows) {
      const spans = this.spansAt(y);
      let ok = false;
      for (const [x0, x1] of spans) {
        if (r.x >= x0 + pad && r.x + r.w <= x1 - pad) { ok = true; break; }
      }
      if (!ok) return false;
    }
    return true;
  }
}
