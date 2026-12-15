import type { ParticleEngine, Particle } from "./particle-engine";
import type { EnginePhrase, HeartFrame, Palette } from "./types";

type Canvas2D = CanvasRenderingContext2D;
type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;

export interface RendererOptions {
  /** Creates scratch canvases (glow, phrase sprites). Injected so tests can run without a DOM. */
  createCanvas?: (w: number, h: number) => AnyCanvas | null;
  /** Upper bound on cached phrase sprites. */
  maxSprites?: number;
}

const defaultCreateCanvas = (w: number, h: number): AnyCanvas | null => {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

interface Sprite {
  canvas: AnyCanvas;
  /** Half-size in device pixels, so the sprite is drawn centred on the phrase. */
  hw: number;
  hh: number;
}

/**
 * Draws the engine state.
 *
 * Shaping and rasterising text is the expensive part of a frame, so each phrase is drawn
 * once into a device-resolution sprite (with its glow baked in) and composited with
 * drawImage afterwards. Sprites are rebuilt only when size, colour, glow or DPR change.
 */
export class HeartRenderer {
  private glow: AnyCanvas | null = null;
  private glowKey = "";
  private order: Particle[] = [];
  private orderVersion = -1;
  private sprites = new Map<string, Sprite>();
  private spriteDpr = 0;
  private createCanvas: NonNullable<RendererOptions["createCanvas"]>;
  private maxSprites: number;
  private probe: Canvas2D | null = null;
  /** Sprites created since construction (exposed for tests and tuning). */
  spritesBuilt = 0;

  constructor(private ctx: Canvas2D, opts: RendererOptions = {}) {
    this.createCanvas = opts.createCanvas ?? defaultCreateCanvas;
    this.maxSprites = opts.maxSprites ?? 900;
  }

  draw(engine: ParticleEngine, palette: Palette, dpr: number, viewW: number, viewH: number) {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, viewW * dpr, viewH * dpr);
    const frame = engine.frame;
    if (!frame) return;
    if (dpr !== this.spriteDpr) {
      this.sprites.clear();
      this.spriteDpr = dpr;
    }

    const beat = engine.beat();
    const pulse = engine.pulseScale();
    const assembled = engine.phase === "heartbeat" || engine.phase === "morphing";
    const assembledness = engine.phase === "scattered" ? 0 : assembled ? 1 : 0.6;

    // Soft heart-shaped glow (pre-rendered once per layout/palette).
    const glow = this.glowFor(engine, palette);
    if (glow) {
      const gw = frame.width * 1.5, gh = frame.height * 1.5;
      ctx.globalAlpha = (0.24 + 0.14 * beat) * assembledness + 0.1;
      ctx.setTransform(dpr * pulse, 0, 0, dpr * pulse, dpr * frame.cx * (1 - pulse), dpr * frame.cy * (1 - pulse));
      ctx.drawImage(glow as CanvasImageSource, frame.cx - gw / 2, frame.cy - gh / 2, gw, gh);
    }

    if (this.orderVersion !== engine.version) {
      // Small text first so the large accents sit on top.
      this.order = engine.particles.slice().sort((a, b) => a.slot.size - b.slot.size);
      this.orderVersion = engine.version;
    }

    const colors = palette.text;
    for (const p of this.order) {
      if (p.alpha < 0.01) continue;
      const phrase = engine.phrase(p.phraseIndex);
      if (!phrase) continue;
      const w = engine.wobble(p);
      const x = frame.cx + (p.x + w.x - frame.cx) * pulse;
      const y = frame.cy + (p.y + w.y - frame.cy) * pulse;
      const s = p.scale * pulse;
      const highlighted = engine.highlighted === p.phraseIndex;
      const color = highlighted ? "#ffffff" : p.slot.tier === 0 ? colors[0] : colors[1 + Math.floor(p.seed * (colors.length - 1))];
      // Restrained glow: only the few largest phrases and the selected one.
      const glowKind = highlighted ? 2 : p.slot.tier === 0 ? 1 : 0;
      const sprite = this.spriteFor(phrase, p.phraseIndex, p.slot.size, color, glowKind, palette, dpr);
      ctx.globalAlpha = highlighted ? 1 : p.alpha * (glowKind === 1 ? 0.9 + 0.1 * beat : 1);
      if (sprite) {
        ctx.setTransform(s, 0, 0, s, dpr * x, dpr * y);
        ctx.drawImage(sprite.canvas as CanvasImageSource, -sprite.hw, -sprite.hh);
      } else {
        // No scratch canvas available: draw text directly.
        ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * x, dpr * y);
        ctx.font = `${phrase.fontStyle} 500 ${p.slot.size}px ${phrase.fontFamily}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = color;
        ctx.fillText(phrase.text, 0, 0);
      }
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  private spriteFor(
    phrase: EnginePhrase,
    index: number,
    size: number,
    color: string,
    glowKind: number,
    palette: Palette,
    dpr: number,
  ): Sprite | null {
    const key = `${index}|${size.toFixed(2)}|${color}|${glowKind}|${glowKind ? palette.glow : ""}`;
    const hit = this.sprites.get(key);
    if (hit) return hit;

    const px = size * dpr;
    const blur = glowKind === 2 ? 14 * dpr : glowKind === 1 ? 8 * dpr : 0;
    const pad = Math.ceil(blur * 1.5 + 2 * dpr);
    // Measure in the sprite's own context; generous height covers stacked marks and descenders.
    this.probe ??= (this.createCanvas(1, 1)?.getContext("2d") as Canvas2D | null) ?? null;
    const pctx = this.probe;
    if (!pctx) return null;
    const font = `${phrase.fontStyle} 500 ${px}px ${phrase.fontFamily}`;
    pctx.font = font;
    const textW = pctx.measureText(phrase.text).width;
    const cw = Math.ceil(textW + pad * 2);
    const ch = Math.ceil(px * phrase.lineHeight * 1.35 + pad * 2);
    const canvas = this.createCanvas(cw, ch);
    const g = canvas?.getContext("2d") as Canvas2D | null;
    if (!canvas || !g) return null;
    g.font = font;
    g.textAlign = "center";
    g.textBaseline = "middle";
    (g as Canvas2D & { direction?: string }).direction = phrase.direction;
    g.fillStyle = color;
    if (blur) {
      g.shadowColor = `rgba(${palette.glow}, ${glowKind === 2 ? 0.95 : 0.7})`;
      g.shadowBlur = blur;
    }
    g.fillText(phrase.text, cw / 2, ch / 2);

    if (this.sprites.size >= this.maxSprites) {
      // Drop the oldest entries (Map preserves insertion order).
      const excess = this.sprites.size - this.maxSprites + 64;
      let i = 0;
      for (const k of this.sprites.keys()) {
        if (i++ >= excess) break;
        this.sprites.delete(k);
      }
    }
    const sprite = { canvas, hw: cw / 2, hh: ch / 2 };
    this.sprites.set(key, sprite);
    this.spritesBuilt++;
    return sprite;
  }

  private glowFor(engine: ParticleEngine, palette: Palette) {
    const frame = engine.frame;
    const mask = engine.mask;
    if (!frame || !mask) return null;
    const key = `${frame.width.toFixed(0)}x${frame.height.toFixed(0)}:${palette.id}`;
    if (key === this.glowKey) return this.glow;
    this.glowKey = key;
    this.glow = renderGlow(this.createCanvas, frame, mask.polygon, palette);
    return this.glow;
  }
}

/** Renders a blurred heart silhouette at quarter resolution (it is blurry anyway). */
function renderGlow(
  create: NonNullable<RendererOptions["createCanvas"]>,
  frame: HeartFrame,
  polygon: Array<{ x: number; y: number }>,
  palette: Palette,
) {
  const q = 0.25;
  const gw = Math.ceil(frame.width * 1.5 * q), gh = Math.ceil(frame.height * 1.5 * q);
  const c = create(gw, gh);
  const g = c?.getContext("2d") as Canvas2D | null;
  if (!c || !g) return null;
  const ox = frame.cx - frame.width * 0.75, oy = frame.cy - frame.height * 0.75;
  // Draw the shape off-canvas and keep only its shadow, which gives a smooth falloff.
  const shift = gw * 2;
  g.shadowColor = `rgba(${palette.glow}, 0.9)`;
  g.shadowBlur = frame.width * 0.09 * q;
  g.shadowOffsetX = shift;
  g.fillStyle = "#000";
  g.beginPath();
  polygon.forEach((p, i) => {
    const x = (p.x - ox) * q - shift, y = (p.y - oy) * q;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  });
  g.closePath();
  g.fill();
  return c;
}
