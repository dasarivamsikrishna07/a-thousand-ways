import { describe, expect, it } from "vitest";
import { createGlyphSupportCheck, firstLetter } from "@/lib/animation/font-support";
import { fontForScript } from "@/lib/animation/fonts";
import { PALETTES } from "@/lib/animation/palettes";
import { ParticleEngine } from "@/lib/animation/particle-engine";
import { HeartRenderer } from "@/lib/animation/renderer";
import { testPhrases } from "./helpers";

/** Minimal recording 2D context: enough for the renderer, and it counts expensive calls. */
function recordingContext() {
  const calls = { fillText: 0, fontSets: 0, shadowDraws: 0, drawImage: 0, clearRect: 0 };
  let font = "";
  let shadowBlur = 0;
  const ctx = {
    setTransform() {}, clearRect() { calls.clearRect++; }, drawImage() { calls.drawImage++; },
    fillText() { calls.fillText++; if (shadowBlur > 0) calls.shadowDraws++; },
    beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {},
    get font() { return font; }, set font(v: string) { font = v; calls.fontSets++; },
    get shadowBlur() { return shadowBlur; }, set shadowBlur(v: number) { shadowBlur = v; },
    globalAlpha: 1, fillStyle: "", shadowColor: "", shadowOffsetX: 0, textAlign: "", textBaseline: "", direction: "ltr",
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

function assembledEngine() {
  const e = new ParticleEngine();
  e.setSettings({ reducedMotion: true });
  e.setViewport(390, 844, { top: 100, bottom: 80, side: 10 });
  const { phrases, widths } = testPhrases();
  e.setPhrases(phrases, widths);
  return e;
}

describe("HeartRenderer", () => {
  /** Scratch canvases backed by recording contexts, so sprite creation can be counted. */
  function scratch() {
    const made: Array<ReturnType<typeof recordingContext>> = [];
    const createCanvas = (w: number, h: number) => {
      const rc = recordingContext();
      (rc.ctx as unknown as { measureText: (t: string) => { width: number } }).measureText = (t: string) => ({ width: t.length * 10 });
      made.push(rc);
      return { width: w, height: h, getContext: () => rc.ctx } as unknown as HTMLCanvasElement;
    };
    return { made, createCanvas };
  }

  it("rasterises each phrase once, then only composites sprites", () => {
    const engine = assembledEngine();
    const { ctx, calls } = recordingContext();
    const { createCanvas } = scratch();
    const r = new HeartRenderer(ctx, { createCanvas });
    r.draw(engine, PALETTES.blush, 2, 390, 844);
    const built = r.spritesBuilt;
    expect(built).toBe(engine.particles.length);
    expect(calls.drawImage).toBe(engine.particles.length + 1); // + cached glow
    expect(calls.fillText).toBe(0); // no text shaping on the main canvas

    calls.drawImage = 0;
    r.draw(engine, PALETTES.blush, 2, 390, 844);
    expect(r.spritesBuilt).toBe(built); // second frame: all cached
    expect(calls.drawImage).toBe(engine.particles.length + 1);
  });

  it("bakes the glow into only the few largest phrases", () => {
    const engine = assembledEngine();
    const { made, createCanvas } = scratch();
    new HeartRenderer(recordingContext().ctx, { createCanvas }).draw(engine, PALETTES.blush, 2, 390, 844);
    const glowing = made.filter((m) => m.calls.shadowDraws > 0).length;
    expect(glowing).toBeLessThanOrEqual(4);
  });

  it("rebuilds sprites when the palette or pixel ratio changes", () => {
    const engine = assembledEngine();
    const { createCanvas } = scratch();
    const r = new HeartRenderer(recordingContext().ctx, { createCanvas });
    r.draw(engine, PALETTES.blush, 2, 390, 844);
    const a = r.spritesBuilt;
    r.draw(engine, PALETTES.lavender, 2, 390, 844);
    expect(r.spritesBuilt).toBeGreaterThan(a);
    const b = r.spritesBuilt;
    r.draw(engine, PALETTES.lavender, 3, 390, 844);
    expect(r.spritesBuilt).toBe(b + engine.particles.length);
  });

  it("falls back to direct text drawing without scratch canvases", () => {
    const engine = assembledEngine();
    const { ctx, calls } = recordingContext();
    new HeartRenderer(ctx, { createCanvas: () => null }).draw(engine, PALETTES.blush, 2, 390, 844);
    expect(calls.fillText).toBe(engine.particles.length);
  });

  it("does nothing harmful before a layout exists", () => {
    const { ctx, calls } = recordingContext();
    new HeartRenderer(ctx, { createCanvas: () => null }).draw(new ParticleEngine(), PALETTES.lavender, 1, 100, 100);
    expect(calls.fillText).toBe(0);
  });
});

describe("fonts", () => {
  it("uses the display face (italic) only for scripts it covers", () => {
    expect(fontForScript("Latn", "Display").family.startsWith("Display")).toBe(true);
    expect(fontForScript("Latn", "Display").style).toBe("italic");
    const telugu = fontForScript("Telu", "Display");
    expect(telugu.family.includes("Display")).toBe(false);
    expect(telugu.style).toBe("normal");
    expect(telugu.lineHeight).toBeGreaterThan(1.3);
    expect(fontForScript("Zzzz", "Display").family).toContain("sans-serif"); // safe fallback
  });
});

describe("glyph support detection", () => {
  /** Fake context whose "rendering" is the glyph itself, with tofu for unsupported chars. */
  const fakeCtx = (supported: (ch: string) => boolean, blank = false) => () => {
    let last = "";
    return {
      clearRect() {}, fillText(t: string) { last = t; }, font: "", textBaseline: "", fillStyle: "",
      getImageData: () => {
        const data = new Uint8ClampedArray(28 * 28 * 4);
        if (blank) return { data };
        const tofu = !supported(last);
        const seed = tofu ? 7 : last.codePointAt(0)!;
        for (let i = 3; i < data.length; i += 4) data[i] = (i * seed) % 251;
        return { data };
      },
    } as unknown as CanvasRenderingContext2D;
  };

  it("accepts scripts with real glyphs and rejects tofu", () => {
    const check = createGlyphSupportCheck(fakeCtx((ch) => ch !== "ꠝ" && ch !== "\u{10FFFF}"));
    expect(check("I love you", "serif")).toBe(true);
    expect(check("ꠝꠥꠁ ꠔꠥꠝꠣꠞꠦ", "serif")).toBe(false);
  });

  it("treats a blank rendering as unsupported and no canvas as supported", () => {
    expect(createGlyphSupportCheck(fakeCtx(() => true, true))("abc", "serif")).toBe(false);
    expect(createGlyphSupportCheck(() => null)("abc", "serif")).toBe(true);
  });

  it("finds the first letter, skipping punctuation", () => {
    expect(firstLetter("'Rwy'n")).toBe("R");
    expect(firstLetter("…")).toBeNull();
  });
});
