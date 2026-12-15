import data from "@/data/translations.json";
import type { EnginePhrase } from "@/lib/animation/types";

/** Real dataset phrases with a deterministic width estimate (no canvas in unit tests). */
export function testPhrases(): { phrases: EnginePhrase[]; widths: number[] } {
  const phrases: EnginePhrase[] = data.entries.map((e) => ({
    id: e.id,
    text: e.phrase,
    direction: e.direction as "ltr" | "rtl",
    fontFamily: "serif",
    fontStyle: "normal",
    lineHeight: 1.2,
  }));
  // ~0.45em per character is close to the display face's average advance.
  const widths = data.entries.map((e) => [...e.phrase].length * 0.45);
  return { phrases, widths };
}
