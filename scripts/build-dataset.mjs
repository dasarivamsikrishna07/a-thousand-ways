#!/usr/bin/env node
/**
 * Builds data/translations.json from a pinned snapshot of the English Wiktionary
 * "I love you" translation table (romantic sense).
 *
 * Every phrase in the output comes verbatim from the snapshot (apart from the
 * mechanical clean-ups listed in CLEANUPS below). This script never invents text:
 * overrides can only *select* among the alternatives Wiktionary lists, flag an
 * entry for review, or exclude it.
 *
 * Usage: node scripts/build-dataset.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SNAPSHOT = "data/sources/wiktionary-I_love_you-rev92711314.wikitext";
const SOURCE = {
  name: "English Wiktionary, “I love you” — translations (romantic sense)",
  url: "https://en.wiktionary.org/w/index.php?title=I_love_you&oldid=92711314",
  revision: 92711314,
  retrieved: "2026-10-10",
  license: "CC BY-SA 4.0",
};

/**
 * Per-language decisions. Keys are the language names as written in the snapshot.
 *   pick:    index of the alternative to use (default 0)
 *   review:  reason the entry needs native-speaker review (sets needs-review)
 *   exclude: reason the entry is left out entirely
 *   name:    display-name override
 *   code:    BCP 47 override when Wiktionary uses a private code
 * Gendered alternatives prefer a man speaking to a woman.
 */
const OVERRIDES = {
  "American Sign Language": { exclude: "Sign language gloss, not written text." },
  Egyptian: { exclude: "Hieroglyphic notation only; no renderable phrase." },
  Sumerian: { exclude: "Cuneiform, flagged by Wiktionary for checking, poor font support." },
  Sindhi: { exclude: "Snapshot provides romanization only, no native-script phrase." },
  "Serbo-Croatian/Cyrillic": { exclude: "Same language as the Latin-script entry; kept once." },
  "Punjabi/Shahmukhi": { exclude: "Same language as the Gurmukhi entry; kept once." },
  "Norwegian/Nynorsk": { exclude: "Written standard of Norwegian; Bokmål entry kept." },
  Amharic: {
    pick: 0,
    review:
      "Wiktionary's gender qualifiers for the two forms look swapped (-ሻ is the feminine suffix). Form chosen is believed to address a woman; confirm with a native speaker.",
  },
  Arabic: { pick: 1 },
  "Arabic/Egyptian Arabic": { pick: 1 },
  Burmese: { pick: 3 },
  Chechen: { pick: 0 },
  Corsican: { pick: 0 },
  Georgian: { pick: 2 },
  Japanese: { pick: 2 },
  Kabyle: { pick: 1 },
  Korean: { pick: 1 },
  Malay: { pick: 3 },
  "Kurdish/Northern Kurdish": { pick: 2 },
  "Persian/Iranian Persian": { pick: 1, name: "Persian", code: "fa" },
  Russian: { pick: 2 },
  "Serbo-Croatian/Latin": { pick: 1 },
  Spanish: { pick: 1 },
  Dutch: { pick: 3 },
  Vietnamese: { pick: 2 },
  Yoruba: { pick: 1 },
  "Norwegian/Bokmål": { name: "Norwegian (Bokmål)" },
  "Chinese/Hokkien": { code: "nan" },
  "Low German/German Low German": { name: "Low German", code: "nds" },
  Phuthi: { code: "bnt-x-phuthi" },
};

/** Sub-headings that name a script or standard rather than a distinct variety. */
const SCRIPT_SUBHEADINGS = new Set(["Cyrillic", "Latin", "Gurmukhi", "Shahmukhi"]);

/** Wiktionary stress marks are a dictionary convention, not everyday spelling. */
const STRIP_STRESS = new Set(["ru", "uk", "be", "bg", "sah"]);

const SCRIPTS = [
  ["Latn", /\p{Script=Latin}/u], ["Cyrl", /\p{Script=Cyrillic}/u], ["Arab", /\p{Script=Arabic}/u],
  ["Hebr", /\p{Script=Hebrew}/u], ["Grek", /\p{Script=Greek}/u], ["Deva", /\p{Script=Devanagari}/u],
  ["Beng", /\p{Script=Bengali}/u], ["Guru", /\p{Script=Gurmukhi}/u], ["Gujr", /\p{Script=Gujarati}/u],
  ["Orya", /\p{Script=Oriya}/u], ["Taml", /\p{Script=Tamil}/u], ["Telu", /\p{Script=Telugu}/u],
  ["Knda", /\p{Script=Kannada}/u], ["Mlym", /\p{Script=Malayalam}/u], ["Sinh", /\p{Script=Sinhala}/u],
  ["Thai", /\p{Script=Thai}/u], ["Laoo", /\p{Script=Lao}/u], ["Mymr", /\p{Script=Myanmar}/u],
  ["Khmr", /\p{Script=Khmer}/u], ["Ethi", /\p{Script=Ethiopic}/u], ["Geor", /\p{Script=Georgian}/u],
  ["Armn", /\p{Script=Armenian}/u], ["Hang", /\p{Script=Hangul}/u], ["Jpan", /[\p{Script=Hiragana}\p{Script=Katakana}]/u],
  ["Hani", /\p{Script=Han}/u], ["Thaa", /\p{Script=Thaana}/u], ["Cher", /\p{Script=Cherokee}/u],
  ["Cans", /\p{Script=Canadian_Aboriginal}/u], ["Sylo", /\p{Script=Syloti_Nagri}/u],
];
const RTL_SCRIPTS = new Set(["Arab", "Hebr", "Thaa"]);

function detectScript(text) {
  for (const [code, re] of SCRIPTS) if (re.test(text)) return code;
  return "Zyyy";
}

const slug = (s) =>
  s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function autonym(code) {
  try {
    const base = code.split("-")[0];
    // Without locale data ICU silently falls back to the English name, which is not an autonym.
    if (Intl.DisplayNames.supportedLocalesOf([base]).length === 0) return undefined;
    const name = new Intl.DisplayNames([base], { type: "language", fallback: "none" }).of(base);
    return name && name.toLowerCase() !== base ? name : undefined;
  } catch {
    return undefined;
  }
}

/** Extract {{t|code|text|tr=...}} style templates with any adjacent {{qualifier|...}}. */
function parseCandidates(body) {
  const out = [];
  const re = /(\{\{(?:qualifier|q)\|([^}]*)\}\}\s*)?\{\{(t\+?|t-check|t\+check)\|([^|}]+)\|([^|}]*)((?:\|[^}]*)?)\}\}(\s*\{\{(?:qualifier|q)\|([^}]*)\}\})?/g;
  for (const m of body.matchAll(re)) {
    const params = Object.fromEntries(
      (m[6] || "").split("|").filter((p) => p.includes("=")).map((p) => p.split(/=(.*)/s).slice(0, 2)),
    );
    out.push({
      template: m[3],
      code: m[4],
      text: m[5],
      tr: params.tr,
      qualifier: m[8] ?? m[2],
    });
  }
  return out;
}

function clean(text, code) {
  let t = text.replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, "$2").normalize("NFC");
  if (STRIP_STRESS.has(code)) t = t.normalize("NFD").replace(/́/g, "").normalize("NFC");
  t = t.replace(/[।‌]+\s*$/u, "").replace(/‌/g, "").replace(/\s+/g, " ").trim();
  return t;
}

const lines = readFileSync(join(root, SNAPSHOT), "utf8").split(/\r?\n/);
const entries = [
  {
    id: "english",
    languageName: "English",
    nativeLanguageName: "English",
    languageCode: "en",
    script: "Latn",
    direction: "ltr",
    phrase: "I love you",
    translationStatus: "verified",
    source: { name: "Source phrase", url: "", license: "n/a" },
    notes: "The phrase every other entry translates.",
  },
];
const excluded = [];
let parent = null;

for (const line of lines) {
  const m = line.match(/^\*(:?)\s*([^:]+?):\s*(.*)$/);
  if (!m) continue;
  const [, isSub, rawName, body] = m;
  if (!isSub) parent = rawName;
  if (rawName.includes("{{")) continue; // qualifier-only sub-lines (e.g. Kansai, Dundee dialect)
  const key = isSub ? `${parent}/${rawName}` : rawName;
  const ov = OVERRIDES[key] ?? {};
  const candidates = parseCandidates(body);
  if (ov.exclude) { excluded.push({ key, reason: ov.exclude }); continue; }
  if (candidates.length === 0) {
    if (body.trim()) excluded.push({ key, reason: "No translation template on this line (bare link or non-text notation)." });
    continue;
  }
  const c = candidates[ov.pick ?? 0];
  if (!c) throw new Error(`Override pick out of range for ${key}`);
  const code = ov.code ?? c.code;
  const phrase = clean(c.text, code);
  if (!phrase) { excluded.push({ key, reason: "Empty phrase." }); continue; }

  let languageName = rawName;
  if (isSub) {
    if (SCRIPT_SUBHEADINGS.has(rawName)) languageName = parent;
    else if (!rawName.includes(parent)) languageName = `${rawName} (${parent})`;
  }
  languageName = ov.name ?? languageName;

  const script = detectScript(phrase);
  const checkFlagged = c.template.includes("check");
  const review = ov.review ?? (checkFlagged ? "Wiktionary marks this translation as needing verification." : undefined);
  const tr = c.tr?.split(" / ")[0]?.trim();
  const notes = [c.qualifier && `Wiktionary qualifier: ${c.qualifier.replace(/\|/g, ", ")}.`, review]
    .filter(Boolean).join(" ");

  entries.push({
    id: slug(languageName),
    languageName,
    ...(autonym(code) ? { nativeLanguageName: autonym(code) } : {}),
    languageCode: code,
    script,
    direction: RTL_SCRIPTS.has(script) ? "rtl" : "ltr",
    phrase,
    ...(tr && script !== "Latn" ? { romanization: tr } : {}),
    translationStatus: review ? "needs-review" : "attested",
    source: SOURCE,
    ...(notes ? { notes } : {}),
  });
}

const out = {
  version: 1,
  generatedFrom: SNAPSHOT,
  attribution: `Translations from ${SOURCE.name}, ${SOURCE.url}, licensed ${SOURCE.license}.`,
  excluded,
  entries,
};
writeFileSync(join(root, "data/translations.json"), JSON.stringify(out, null, 2) + "\n");
const byStatus = entries.reduce((a, e) => ((a[e.translationStatus] = (a[e.translationStatus] ?? 0) + 1), a), {});
console.log(`Wrote ${entries.length} entries (${JSON.stringify(byStatus)}), excluded ${excluded.length}.`);
