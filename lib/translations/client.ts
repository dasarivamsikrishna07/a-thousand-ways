import type { TranslationDataset, TranslationEntry } from "./schema";

/** The subset of an entry the browser needs (provenance is shown once, not per entry). */
export type ClientEntry = Pick<
  TranslationEntry,
  "id" | "languageName" | "nativeLanguageName" | "languageCode" | "script" | "direction" | "phrase" | "romanization" | "translationStatus" | "notes"
>;

export function toClientEntries(data: TranslationDataset): ClientEntry[] {
  return data.entries.map((e) => ({
    id: e.id,
    languageName: e.languageName,
    ...(e.nativeLanguageName ? { nativeLanguageName: e.nativeLanguageName } : {}),
    languageCode: e.languageCode,
    script: e.script,
    direction: e.direction,
    phrase: e.phrase,
    ...(e.romanization ? { romanization: e.romanization } : {}),
    translationStatus: e.translationStatus,
    ...(e.notes ? { notes: e.notes } : {}),
  }));
}

/** Case- and accent-insensitive search over names, phrase and romanization. */
export function searchEntries(entries: ClientEntry[], query: string): ClientEntry[] {
  const fold = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  const q = fold(query.trim());
  if (!q) return entries;
  return entries.filter((e) =>
    [e.languageName, e.nativeLanguageName, e.phrase, e.romanization, e.languageCode].some((v) => v && fold(v).includes(q)),
  );
}
