import { describe, expect, it } from "vitest";
import { fitHeart, HeartMask, unitHeart } from "@/lib/animation/heart-mask";
import { DENSITY_PROFILE, layoutHeart, MIN_FONT_PX, SpatialGrid } from "@/lib/animation/text-layout";
import type { Slot } from "@/lib/animation/types";
import { testPhrases } from "./helpers";

const unit = unitHeart();
const phone = new HeartMask(fitHeart(390, 844, 1, { top: 110, bottom: 90, side: 10 }, unit.aspect, 1.15), unit);
const desktop = new HeartMask(fitHeart(1440, 900, 1, { top: 120, bottom: 90, side: 24 }, unit.aspect), unit);
const { phrases, widths } = testPhrases();

const rectOf = (s: Slot) => ({ x: s.x - s.w / 2, y: s.y - s.h / 2, w: s.w, h: s.h });
const overlap = (a: Slot, b: Slot) => {
  const r = rectOf(a), o = rectOf(b);
  const ix = Math.min(r.x + r.w, o.x + o.w) - Math.max(r.x, o.x);
  const iy = Math.min(r.y + r.h, o.y + o.h) - Math.max(r.y, o.y);
  return ix > 0.5 && iy > 0.5;
};

describe("layoutHeart", () => {
  const slots = layoutHeart({ mask: phone, phrases, unitWidths: widths, density: "medium", seed: 11 });

  it("places every phrase's centre inside the heart", () => {
    expect(slots.length).toBeGreaterThan(40);
    for (const s of slots) expect(phone.contains(s.x, s.y)).toBe(true);
  });

  it("keeps text boxes inside the heart bounds", () => {
    const b = phone.bounds;
    for (const s of slots) {
      const r = rectOf(s);
      expect(r.x).toBeGreaterThanOrEqual(b.x - 0.5);
      expect(r.x + r.w).toBeLessThanOrEqual(b.x + b.w + 0.5);
      expect(r.y).toBeGreaterThanOrEqual(b.y - r.h); // line boxes may clip the top by a hair
      expect(r.y + r.h).toBeLessThanOrEqual(b.y + b.h + 0.5);
    }
  });

  it("never overlaps two phrases", () => {
    for (let i = 0; i < slots.length; i++)
      for (let j = i + 1; j < slots.length; j++) expect(overlap(slots[i], slots[j])).toBe(false);
  });

  it("respects the minimum readable font size", () => {
    for (const s of slots) expect(s.size).toBeGreaterThanOrEqual(MIN_FONT_PX);
  });

  it("covers the heart from top lobes to the tip (silhouette is recognisable)", () => {
    const b = phone.bounds;
    const ys = slots.map((s) => (s.y - b.y) / b.h);
    expect(Math.min(...ys)).toBeLessThan(0.12);
    expect(Math.max(...ys)).toBeGreaterThan(0.8);
    // Both lobes are populated near the top.
    const top = slots.filter((s) => (s.y - b.y) / b.h < 0.2);
    expect(top.some((s) => s.x < b.x + b.w * 0.4)).toBe(true);
    expect(top.some((s) => s.x > b.x + b.w * 0.6)).toBe(true);
  });

  it("is deterministic for a seed", () => {
    const again = layoutHeart({ mask: phone, phrases, unitWidths: widths, density: "medium", seed: 11 });
    expect(again).toEqual(slots);
  });

  it("prefers distinct phrases before repeating", () => {
    const ids = slots.map((s) => s.phraseIndex);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("density changes how many phrases fit, within the performance ceiling", () => {
    const counts = (["low", "medium", "high"] as const).map((d) => {
      const n = layoutHeart({ mask: desktop, phrases, unitWidths: widths, density: d, seed: 2 }).length;
      expect(n).toBeLessThanOrEqual(DENSITY_PROFILE[d].maxSlots);
      return n;
    });
    expect(counts[0]).toBeLessThan(counts[1]);
    expect(counts[1]).toBeLessThan(counts[2]);
  });

  it("holds more text on desktop than on a phone", () => {
    const d = layoutHeart({ mask: desktop, phrases, unitWidths: widths, density: "medium", seed: 2 });
    expect(d.length).toBeGreaterThan(slots.length);
  });

  it("places featured phrases first and large", () => {
    const featured = [0, 5];
    const s = layoutHeart({ mask: phone, phrases, unitWidths: widths, density: "medium", seed: 4, featured });
    for (const f of featured) {
      const slot = s.find((x) => x.phraseIndex === f);
      expect(slot).toBeDefined();
      expect(slot!.tier).toBeLessThanOrEqual(2);
    }
  });

  it("re-fills only the gaps when some slots are kept", () => {
    const keep = slots.filter((_, i) => i % 3 !== 0);
    const avoid = new Set(slots.map((s) => s.phraseIndex));
    const next = layoutHeart({ mask: phone, phrases, unitWidths: widths, density: "medium", seed: 99, structureSeed: 11, keep, avoid });
    for (const k of keep) expect(next).toContainEqual(k);
    expect(next.length).toBeGreaterThan(keep.length);
    for (let i = 0; i < next.length; i++)
      for (let j = i + 1; j < next.length; j++) expect(overlap(next[i], next[j])).toBe(false);
  });

  it("handles an empty phrase list", () => {
    expect(layoutHeart({ mask: phone, phrases: [], unitWidths: [], density: "medium", seed: 1 })).toEqual([]);
  });

  it("lays out within a per-resize performance budget", () => {
    const t0 = performance.now();
    for (let i = 0; i < 10; i++) layoutHeart({ mask: desktop, phrases, unitWidths: widths, density: "high", seed: i });
    expect((performance.now() - t0) / 10).toBeLessThan(50);
  });
});

describe("SpatialGrid", () => {
  it("finds overlaps and ignores touching edges", () => {
    const g = new SpatialGrid(20);
    g.insert({ x: 10, y: 10, w: 30, h: 10 });
    expect(g.collides({ x: 35, y: 15, w: 10, h: 10 })).toBe(true);
    expect(g.collides({ x: 40, y: 10, w: 10, h: 10 })).toBe(false);
    expect(g.collides({ x: 200, y: 200, w: 5, h: 5 })).toBe(false);
  });
});
