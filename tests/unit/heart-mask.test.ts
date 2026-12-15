import { describe, expect, it } from "vitest";
import { fitHeart, heartPoint, HeartMask, pointInPolygon, unitHeart } from "@/lib/animation/heart-mask";

describe("heart curve", () => {
  it("matches the parametric formula at key angles", () => {
    expect(heartPoint(0)).toEqual({ x: 0, y: 5 }); // the cleft: 13 - 5 - 2 - 1
    const tip = heartPoint(Math.PI);
    expect(tip.x).toBeCloseTo(0, 10);
    expect(tip.y).toBeCloseTo(-17, 10); // the point: -13 - 5 + 2 - 1
    expect(heartPoint(Math.PI / 2).x).toBeCloseTo(16, 10); // widest point
  });

  it("normalises into the unit box with y pointing down", () => {
    const { polygon, aspect } = unitHeart(400);
    const xs = polygon.map((p) => p.x), ys = polygon.map((p) => p.y);
    expect(Math.min(...xs)).toBeCloseTo(0, 6);
    expect(Math.max(...xs)).toBeCloseTo(1, 6);
    expect(Math.min(...ys)).toBeCloseTo(0, 6);
    expect(Math.max(...ys)).toBeCloseTo(1, 6);
    // The tip (t = π) is at the bottom after flipping.
    expect(polygon[200].y).toBeCloseTo(1, 6);
    expect(aspect).toBeGreaterThan(1);
    expect(aspect).toBeLessThan(1.2);
  });
});

describe("fitHeart", () => {
  const { aspect } = unitHeart();
  const insets = { top: 100, bottom: 80, side: 10 };

  it("fits inside the viewport minus insets on a phone", () => {
    const f = fitHeart(390, 844, 1, insets, aspect);
    expect(f.width).toBeLessThanOrEqual(370 + 1e-9);
    expect(f.height).toBeLessThanOrEqual(844 - 180);
    expect(f.cx - f.width / 2).toBeGreaterThanOrEqual(10 - 1e-9);
    expect(f.cy - f.height / 2).toBeGreaterThanOrEqual(100);
  });

  it("is height-limited on a wide desktop and respects scale", () => {
    const full = fitHeart(1440, 900, 1, insets, aspect);
    expect(full.height).toBeCloseTo(900 - 180, 6);
    const small = fitHeart(1440, 900, 0.6, insets, aspect);
    expect(small.width).toBeCloseTo(full.width * 0.6, 6);
  });

  it("stretch makes the heart taller without exceeding the available height", () => {
    const plain = fitHeart(390, 844, 1, insets, aspect, 1);
    const tall = fitHeart(390, 844, 1, insets, aspect, 1.2);
    expect(tall.height / tall.width).toBeCloseTo((plain.height / plain.width) * 1.2, 6);
    expect(tall.height).toBeLessThanOrEqual(844 - 180);
  });
});

describe("containment", () => {
  const frame = { cx: 200, cy: 200, width: 300, height: 280 };
  const mask = new HeartMask(frame);

  it("contains the centre and excludes the cleft, corners and outside", () => {
    expect(mask.contains(200, 200)).toBe(true);
    expect(mask.contains(200, 200 - 140 + 5)).toBe(false); // the dip between the lobes
    expect(mask.contains(52, 62)).toBe(false); // bounding-box corner
    expect(mask.contains(200, 345)).toBe(false); // below the tip
    expect(mask.contains(500, 200)).toBe(false);
  });

  it("agrees with ray casting for scanline spans", () => {
    for (let y = 70; y <= 330; y += 13) {
      for (const [a, b] of mask.spansAt(y)) {
        const mid = (a + b) / 2;
        expect(pointInPolygon({ x: mid, y: Math.round(y) }, mask.polygon)).toBe(true);
      }
    }
  });

  it("has two spans across the lobes and one lower down", () => {
    expect(mask.spansAt(200 - 140 + 15)).toHaveLength(2);
    expect(mask.spansAt(250)).toHaveLength(1);
  });

  it("rectInside rejects rectangles crossing the outline", () => {
    expect(mask.rectInside({ x: 180, y: 190, w: 40, h: 12 })).toBe(true);
    expect(mask.rectInside({ x: 40, y: 190, w: 60, h: 12 })).toBe(false);
    expect(mask.rectInside({ x: 180, y: 60, w: 40, h: 12 })).toBe(false); // straddles the cleft
  });
});
