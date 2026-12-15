export type TranslationStatus = "verified" | "attested" | "needs-review";

export interface TranslationSource {
  name: string;
  url: string;
  revision?: number;
  retrieved?: string;
  license: string;
}

export interface TranslationEntry {
  /** Stable, unique, kebab-case id. */
  id: string;
  /** English name of the language or variety. */
  languageName: string;
  /** The language's own name for itself (from CLDR), when available. */
  nativeLanguageName?: string;
  /** BCP 47 language tag. Unique per entry: one entry per language. */
  languageCode: string;
  /** ISO 15924 script code of `phrase`. One language may appear in different scripts elsewhere. */
  script: string;
  direction: "ltr" | "rtl";
  /** “I love you” in the language, in its native script. */
  phrase: string;
  /** Latin transliteration, only when supplied by the source. */
  romanization?: string;
  /**
   * verified      — confirmed by a fluent speaker (see notes)
   * attested      — taken from a cited reference, not yet confirmed by a speaker
   * needs-review  — the source or our own review flagged doubt
   */
  translationStatus: TranslationStatus;
  source: TranslationSource;
  notes?: string;
}

export interface TranslationDataset {
  version: number;
  generatedFrom: string;
  attribution: string;
  excluded: Array<{ key: string; reason: string }>;
  entries: TranslationEntry[];
}
