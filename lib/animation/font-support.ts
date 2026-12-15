/**
 * Detects scripts the device cannot render, so the heart never shows "tofu" boxes.
 *
 * A character is drawn next to a codepoint that no font covers (a noncharacter). If the
 * two renderings are pixel-identical (both the .notdef box) or the character draws
 * nothing at all, the script is treated as unsupported. Results are cached per script.
 */
const MISSING = "\u{10FFFF}";
const SIZE = 28;

export type GlyphCheck = (sample: string, fontFamily: string) => boolean;

export function createGlyphSupportCheck(
  createCtx: () => CanvasRenderingContext2D | null = defaultCtx,
): GlyphCheck {
  const ctx = createCtx();
  const cache = new Map<string, boolean>();
  if (!ctx) return () => true; // can't tell; assume supported rather than hide content

  const render = (ch: string, family: string) => {
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.font = `${SIZE - 6}px ${family}`;
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#000";
    ctx.fillText(ch, 2, SIZE / 2);
    return ctx.getImageData(0, 0, SIZE, SIZE).data;
  };

  return (sample, family) => {
    const ch = firstLetter(sample);
    if (!ch) return true;
    const key = `${ch}|${family}`;
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    const a = render(ch, family);
    const b = render(MISSING, family);
    let identical = true;
    let inked = false;
    for (let i = 3; i < a.length; i += 4) {
      if (a[i] !== 0) inked = true;
      if (a[i] !== b[i]) identical = false;
    }
    const ok = inked && !identical;
    cache.set(key, ok);
    return ok;
  };
}

/** First character that is a letter or mark (skips spaces and punctuation). */
export function firstLetter(text: string): string | null {
  const m = text.match(/\p{L}/u);
  return m ? m[0] : null;
}

function defaultCtx(): CanvasRenderingContext2D | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = SIZE;
  c.height = SIZE;
  return c.getContext("2d", { willReadFrequently: true });
}
