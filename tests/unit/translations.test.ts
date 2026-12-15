import { describe, expect, it } from "vitest";
import raw from "@/data/translations.json";
import { searchEntries, toClientEntries } from "@/lib/translations/client";
import type { TranslationDataset, TranslationEntry } from "@/lib/translations/schema";
import { phraseKey, validateDataset } from "@/lib/translations/validate";

const data = raw as TranslationDataset;
const clone = (): TranslationDataset => JSON.parse(JSON.stringify(data));
const entry = (over: Partial<TranslationEntry> = {}): TranslationEntry => ({
  id: "test-lang",
  languageName: "Test",
  languageCode: "tst",
  script: "Latn",
  direction: "ltr",
  phrase: "lorem",
  translationStatus: "attested",
  source: { name: "x", url: "https://example.org", license: "CC BY-SA 4.0" },
  ...over,
});

describe("shipped dataset", () => {
  const report = validateDataset(data);

  it("passes validation with no errors", () => {
    expect(report.issues.filter((i) => i.level === "error")).toEqual([]);
    expect(report.ok).toBe(true);
  });

  it("supports at least 100 distinct languages, one entry each", () => {
    expect(report.stats.distinctLanguages).toBeGreaterThanOrEqual(100);
    expect(report.stats.distinctLanguages).toBe(report.stats.entries);
  });

  it("has unique ids", () => {
    const ids = data.entries.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("includes the priority languages", () => {
    const codes = new Set(data.entries.map((e) => e.languageCode));
    for (const c of ["en", "tl", "te", "hi", "ta", "bn", "es", "fr", "pt", "it", "de", "nl", "el", "ru", "uk", "ar", "fa", "he", "ja", "ko", "cmn", "th", "vi", "id", "ms", "sw", "tr", "pl", "ro", "sv", "nb", "fi", "ga", "cy", "is", "ne", "si", "my", "km", "lo", "mn", "am", "yo", "zu"]) {
      expect(codes, c).toContain(c);
    }
  });

  it("preserves native scripts (many writing systems, not just Latin)", () => {
    expect(report.stats.scripts).toBeGreaterThanOrEqual(20);
    const byId = new Map(data.entries.map((e) => [e.id, e]));
    expect(byId.get("telugu")!.phrase).toBe("నేను నిన్ను ప్రేమిస్తున్నాను");
    expect(byId.get("tagalog")!.phrase).toBe("mahal kita");
    expect(byId.get("hebrew")!.direction).toBe("rtl");
  });

  it("cites a pinned source revision for every non-verified entry", () => {
    for (const e of data.entries.filter((x) => x.translationStatus !== "verified")) {
      expect(e.source.url).toMatch(/oldid=\d+/);
      expect(e.source.license).toBe("CC BY-SA 4.0");
    }
  });

  it("explains every needs-review entry", () => {
    for (const e of data.entries.filter((x) => x.translationStatus === "needs-review")) expect(e.notes).toBeTruthy();
  });

  it("records why candidates were excluded", () => {
    for (const x of data.excluded) expect(x.reason.length).toBeGreaterThan(5);
  });
});

describe("validator", () => {
  it("rejects duplicate ids", () => {
    const d = clone();
    d.entries.push({ ...d.entries[1], languageCode: "zzz" });
    expect(validateDataset(d).issues.some((i) => i.message.includes("Duplicate id"))).toBe(true);
  });

  it("rejects a second entry for the same language (count inflation)", () => {
    const d = clone();
    d.entries.push(entry({ id: "spanish-2", languageCode: "es", phrase: "te quiero mucho" }));
    expect(validateDataset(d).ok).toBe(false);
  });

  it("detects spelling variants of the same phrase as duplicates", () => {
    expect(phraseKey("Je t'aime!")).toBe(phraseKey("je taime"));
    expect(phraseKey("ámote")).toBe(phraseKey("amote"));
  });

  it("rejects empty phrases, bad codes, wrong direction and unknown statuses", () => {
    const cases: Array<Partial<TranslationEntry>> = [
      { phrase: "" },
      { phrase: "  padded " },
      { languageCode: "English" },
      { script: "latin" },
      { script: "Arab", direction: "ltr", phrase: "أحبك" },
      { translationStatus: "machine" as never },
      { romanization: "" },
      { source: { name: "x", url: "", license: "x" } },
    ];
    for (const c of cases) {
      const d = clone();
      d.entries = [entry(c)];
      expect(validateDataset(d).ok, JSON.stringify(c)).toBe(false);
    }
  });

  it("accepts entries without romanization", () => {
    const d = clone();
    d.entries = [entry()];
    expect(validateDataset(d).ok).toBe(true);
  });

  it("rejects non-NFC text", () => {
    const d = clone();
    d.entries = [entry({ phrase: "té" })];
    expect(validateDataset(d).ok).toBe(false);
  });
});

describe("client entries", () => {
  const entries = toClientEntries(data);

  it("strips per-entry provenance but keeps what the UI needs", () => {
    expect(entries).toHaveLength(data.entries.length);
    expect(entries[0]).not.toHaveProperty("source");
    expect(entries.find((e) => e.id === "japanese")!.romanization).toBe("ai-shiteru");
  });

  it("searches names, native names, phrases and romanization, ignoring accents", () => {
    expect(searchEntries(entries, "telugu").map((e) => e.id)).toEqual(["telugu"]);
    expect(searchEntries(entries, "తెలుగు").map((e) => e.id)).toEqual(["telugu"]);
    expect(searchEntries(entries, "ai-shiteru").map((e) => e.id)).toContain("japanese");
    expect(searchEntries(entries, "francais").map((e) => e.id)).toContain("french");
    expect(searchEntries(entries, "  ")).toHaveLength(entries.length);
  });
});
