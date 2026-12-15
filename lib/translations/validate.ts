// Type-only import keeps this file runnable directly by Node (scripts/validate-dataset.ts).
import type { TranslationDataset, TranslationEntry, TranslationStatus } from "./schema";

export const TRANSLATION_STATUSES: readonly TranslationStatus[] = ["verified", "attested", "needs-review"];

export interface ValidationIssue {
  level: "error" | "warning";
  id?: string;
  message: string;
}

export interface ValidationReport {
  ok: boolean;
  issues: ValidationIssue[];
  stats: {
    entries: number;
    distinctLanguages: number;
    scripts: number;
    byStatus: Record<string, number>;
  };
}

const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// BCP 47 shape check (language[-script][-region][-variant][-x-private]); not a registry lookup.
const BCP47_RE = /^[a-z]{2,3}(?:-[A-Z][a-z]{3})?(?:-(?:[A-Z]{2}|\d{3}))?(?:-[a-z0-9]{5,8})*(?:-x(?:-[a-z0-9]{1,8})+)?$/;
const SCRIPT_RE = /^[A-Z][a-z]{3}$/;
const RTL_SCRIPTS = new Set(["Arab", "Hebr", "Thaa", "Syrc", "Nkoo", "Adlm"]);

/** Normalises a phrase for duplicate detection: case, accents, punctuation and spacing. */
export function phraseKey(phrase: string): string {
  return phrase
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[\p{P}\p{S}\s]+/gu, "");
}

export function validateDataset(data: TranslationDataset): ValidationReport {
  const issues: ValidationIssue[] = [];
  const err = (message: string, id?: string) => issues.push({ level: "error", id, message });
  const warn = (message: string, id?: string) => issues.push({ level: "warning", id, message });

  if (!Array.isArray(data?.entries)) {
    err("Dataset has no entries array.");
    return { ok: false, issues, stats: { entries: 0, distinctLanguages: 0, scripts: 0, byStatus: {} } };
  }

  const ids = new Set<string>();
  const codes = new Map<string, string>();
  const phrasesByCode = new Map<string, Set<string>>();
  const phraseOwners = new Map<string, string[]>();

  data.entries.forEach((e: TranslationEntry, i) => {
    const where = e?.id ?? `#${i}`;
    if (!e || typeof e !== "object") return err(`Entry ${i} is not an object.`);
    if (typeof e.id !== "string" || !ID_RE.test(e.id)) err(`Invalid id "${e.id}".`, where);
    else if (ids.has(e.id)) err(`Duplicate id "${e.id}".`, where);
    else ids.add(e.id);

    for (const f of ["languageName", "languageCode", "script", "phrase"] as const) {
      if (typeof e[f] !== "string" || !e[f].trim()) err(`Missing or empty "${f}".`, where);
    }
    if (typeof e.phrase === "string" && e.phrase !== e.phrase.trim()) err("Phrase has leading/trailing whitespace.", where);
    if (typeof e.phrase === "string" && e.phrase.normalize("NFC") !== e.phrase) err("Phrase is not NFC-normalised.", where);
    if (typeof e.phrase === "string" && /�/.test(e.phrase)) err("Phrase contains a replacement character (encoding damage).", where);
    if (typeof e.languageCode === "string" && !BCP47_RE.test(e.languageCode)) err(`"${e.languageCode}" is not a well-formed BCP 47 tag.`, where);
    if (typeof e.script === "string" && !SCRIPT_RE.test(e.script)) err(`"${e.script}" is not an ISO 15924 code.`, where);
    if (e.direction !== "ltr" && e.direction !== "rtl") err(`Invalid direction "${e.direction}".`, where);
    else if (RTL_SCRIPTS.has(e.script) !== (e.direction === "rtl")) err(`Direction "${e.direction}" does not match script ${e.script}.`, where);
    if (!TRANSLATION_STATUSES.includes(e.translationStatus)) err(`Invalid translationStatus "${e.translationStatus}".`, where);
    if (e.romanization !== undefined && (typeof e.romanization !== "string" || !e.romanization.trim()))
      err("romanization, when present, must be a non-empty string.", where);
    if (!e.source || typeof e.source.name !== "string" || !e.source.name) err("Missing source.", where);
    if (e.translationStatus !== "verified" && e.source && !e.source.url) err("Non-verified entries must cite a source URL.", where);
    if (e.translationStatus === "needs-review" && !e.notes) warn("needs-review entry has no note explaining why.", where);

    // One entry per language: a second entry for the same code would inflate the count.
    if (typeof e.languageCode === "string") {
      const prev = codes.get(e.languageCode);
      if (prev) err(`Language code "${e.languageCode}" already used by "${prev}" (one entry per language).`, where);
      else codes.set(e.languageCode, where);
    }

    if (typeof e.phrase === "string") {
      const k = phraseKey(e.phrase);
      const set = phrasesByCode.get(e.languageCode) ?? new Set();
      if (set.has(k)) err("Duplicate phrase (spelling variant) within the same language.", where);
      set.add(k);
      phrasesByCode.set(e.languageCode, set);
      phraseOwners.set(k, [...(phraseOwners.get(k) ?? []), where]);
    }
  });

  for (const [, owners] of phraseOwners) {
    if (owners.length > 1) warn(`Identical phrase shared by ${owners.join(", ")} (fine for related languages; check it is not a copy-paste).`);
  }

  const byStatus: Record<string, number> = {};
  for (const e of data.entries) byStatus[e.translationStatus] = (byStatus[e.translationStatus] ?? 0) + 1;

  return {
    ok: !issues.some((i) => i.level === "error"),
    issues,
    stats: {
      entries: data.entries.length,
      distinctLanguages: codes.size,
      scripts: new Set(data.entries.map((e) => e.script)).size,
      byStatus,
    },
  };
}
