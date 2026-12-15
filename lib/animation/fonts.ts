/**
 * Script-aware font stacks built only from fonts that ship with common operating
 * systems (Apple, Windows, Android/Noto), so no per-language web fonts are downloaded.
 * The browser still falls back glyph-by-glyph if none of these are present.
 */
const SCRIPT_FONTS: Record<string, string[]> = {
  Arab: ["Geeza Pro", "Noto Naskh Arabic", "Segoe UI", "Tahoma"],
  Hebr: ["Arial Hebrew", "Noto Sans Hebrew", "Segoe UI"],
  Deva: ["Kohinoor Devanagari", "Noto Sans Devanagari", "Nirmala UI", "Mangal"],
  Beng: ["Kohinoor Bangla", "Noto Sans Bengali", "Nirmala UI", "Vrinda"],
  Guru: ["Gurmukhi MN", "Noto Sans Gurmukhi", "Nirmala UI", "Raavi"],
  Gujr: ["Gujarati Sangam MN", "Noto Sans Gujarati", "Nirmala UI"],
  Orya: ["Oriya Sangam MN", "Noto Sans Oriya", "Nirmala UI", "Kalinga"],
  Taml: ["Tamil Sangam MN", "Noto Sans Tamil", "Nirmala UI", "Latha"],
  Telu: ["Kohinoor Telugu", "Telugu Sangam MN", "Noto Sans Telugu", "Nirmala UI", "Gautami"],
  Knda: ["Kannada Sangam MN", "Noto Sans Kannada", "Nirmala UI", "Tunga"],
  Mlym: ["Malayalam Sangam MN", "Noto Sans Malayalam", "Nirmala UI", "Kartika"],
  Sinh: ["Sinhala Sangam MN", "Noto Sans Sinhala", "Nirmala UI", "Iskoola Pota"],
  Thai: ["Thonburi", "Noto Sans Thai", "Leelawadee UI", "Tahoma"],
  Laoo: ["Lao Sangam MN", "Noto Sans Lao", "Leelawadee UI", "Lao UI"],
  Mymr: ["Myanmar Sangam MN", "Noto Sans Myanmar", "Myanmar Text"],
  Khmr: ["Khmer Sangam MN", "Noto Sans Khmer", "Leelawadee UI", "Khmer UI"],
  Ethi: ["Kefa", "Noto Sans Ethiopic", "Ebrima", "Nyala"],
  Geor: ["Noto Sans Georgian", "Sylfaen"],
  Armn: ["Mshtakan", "Noto Sans Armenian", "Sylfaen"],
  Hang: ["Apple SD Gothic Neo", "Noto Sans CJK KR", "Noto Sans KR", "Malgun Gothic"],
  Jpan: ["Hiragino Mincho ProN", "Hiragino Sans", "Noto Serif CJK JP", "Noto Sans CJK JP", "Yu Mincho", "Yu Gothic"],
  Hani: ["PingFang TC", "Noto Sans CJK TC", "Noto Sans TC", "Microsoft JhengHei", "Microsoft YaHei"],
  Thaa: ["Noto Sans Thaana", "MV Boli"],
  Cher: ["Plantagenet Cherokee", "Noto Sans Cherokee", "Gadugi"],
  Cans: ["Euphemia UCAS", "Noto Sans Canadian Aboriginal", "Gadugi"],
  Sylo: ["Noto Sans Syloti Nagri"],
};

/** Scripts with tall stacked marks need a taller line box to avoid clipping neighbours. */
const TALL_SCRIPTS = new Set(["Thai", "Laoo", "Mymr", "Khmr", "Deva", "Beng", "Guru", "Orya", "Telu", "Knda", "Mlym", "Sinh", "Taml", "Thaa", "Arab"]);

/** Scripts the Latin display face (and its italic) covers. */
const DISPLAY_SCRIPTS = new Set(["Latn", "Cyrl", "Grek"]);

export const BASE_FALLBACK = 'system-ui, -apple-system, "Segoe UI", "Noto Sans", sans-serif';

const quote = (f: string) => (/^[\w-]+$/.test(f) ? f : `"${f}"`);

export interface ScriptFont {
  family: string;
  style: "italic" | "normal";
  lineHeight: number;
}

/**
 * @param displayFamily the loaded display font's family (e.g. from next/font), used for
 * Latin, Cyrillic and Greek.
 */
export function fontForScript(script: string, displayFamily: string): ScriptFont {
  const display = DISPLAY_SCRIPTS.has(script);
  const specific = (SCRIPT_FONTS[script] ?? []).map(quote);
  const family = [...(display ? [displayFamily] : []), ...specific, BASE_FALLBACK].join(", ");
  return {
    family,
    style: display ? "italic" : "normal",
    lineHeight: TALL_SCRIPTS.has(script) ? 1.5 : script === "Hani" || script === "Jpan" || script === "Hang" ? 1.25 : 1.2,
  };
}
