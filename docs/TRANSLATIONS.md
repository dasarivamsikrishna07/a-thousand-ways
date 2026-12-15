# Translations

## What ships

`data/translations.json` holds **206 entries, one per language** (206 distinct BCP 47
codes), across 28 scripts:

| status | count | meaning |
| --- | --- | --- |
| `verified` | 1 | confirmed by a fluent speaker (currently only English, the source phrase) |
| `attested` | 197 | taken verbatim from a cited, pinned reference; **not** yet confirmed by a speaker |
| `needs-review` | 8 | the source flagged it for checking, or our review found a doubt (see `notes`) |

Run `npm run validate:data` for the current numbers.

No translation was written by hand or generated. Every phrase comes from the English
Wiktionary "I love you" translation table (romantic sense), **revision 92711314
(2026‑09‑17)**, saved verbatim in `data/sources/`. It's licensed CC BY-SA 4.0, and the
attribution is shown in the app's language explorer.

### How the source was turned into data (`scripts/build-dataset.mjs`)

- One entry per language line. Where Wiktionary lists several forms, an override may
  **select** another listed form (never add text). For example, the commonly used
  Japanese 愛してる over 大好き, or, where forms are gendered, a man speaking to a woman.
  Every override is in the `OVERRIDES` table with its reason.
- Mechanical clean-up only: wiki links removed, NFC normalisation, dictionary stress
  accents stripped for Russian/Ukrainian/Belarusian/Bulgarian/Yakut, a trailing danda
  (।) removed from Nepali.
- Romanization is included only when Wiktionary supplies it (`tr=`); it's never invented.
- `nativeLanguageName` comes from CLDR via ICU (`Intl.DisplayNames`), and only when ICU has
  real locale data. Otherwise it's omitted rather than given an English name.
- Script (ISO 15924) is detected from the phrase's characters, and direction from the script.
- **Excluded** (listed with reasons in `excluded`): sign-language gloss, hieroglyphs,
  cuneiform, a romanization-only entry, and duplicate scripts/standards of an included
  language (Serbo-Croatian Cyrillic, Punjabi Shahmukhi, Norwegian Nynorsk), so the count
  isn't inflated.

### Known review items

`needs-review` entries carry a note. They include Amharic, where Wiktionary's gender
qualifiers appear swapped, and Bhojpuri, whose listed phrase reads more like "I've grown
attached to you". When a fluent speaker confirms any phrase (especially the
featured ones in `content/experience.ts`), set `translationStatus: "verified"` and note who
reviewed it.

## Entry format

```jsonc
{
  "id": "telugu",                       // unique kebab-case
  "languageName": "Telugu",
  "nativeLanguageName": "తెలుగు",        // optional
  "languageCode": "te",                 // BCP 47, unique: one entry per language
  "script": "Telu",                     // ISO 15924
  "direction": "ltr",
  "phrase": "నేను నిన్ను ప్రేమిస్తున్నాను",
  "romanization": "…",                  // optional; only from a source
  "translationStatus": "attested",      // verified | attested | needs-review
  "source": { "name": "…", "url": "…oldid=…", "revision": 92711314, "retrieved": "2026-10-10", "license": "CC BY-SA 4.0" },
  "notes": "…"                          // optional; required in spirit for needs-review
}
```

## Adding or correcting a language

1. Find a **reliable, citable** source: a dictionary, a published reference, or a fluent
   speaker who agrees to be noted. Don't use machine translation.
2. Add the entry to `data/translations.json`. If you used the Wiktionary snapshot, add an
   override in `scripts/build-dataset.mjs` and run `npm run build:data` instead, so the file
   stays reproducible. (A rebuild overwrites hand edits, so for non-Wiktionary sources
   prefer extending the build script with a small `EXTRA_ENTRIES` list.)
3. Set the status honestly: `verified` only after a speaker confirms it, and say who in `notes`.
4. Run `npm run validate:data`. The validator rejects duplicate ids, a second entry for an
   existing language code (spelling variants don't count as new languages), empty or
   non-NFC phrases, malformed codes, direction/script mismatches, and non-verified entries
   without a source URL. Identical phrases in *different* languages are only warnings,
   since Sotho and Tswana really do share "ke a go rata".
5. Run `npm test`. The dataset tests check the count, the priority languages and provenance.
6. Check how it renders: open the explorer and search for it. If the device has no font for
   the script, the canvas falls back to the romanization or skips the phrase.

The animation reads the dataset at build time. No engine change is needed to add languages.

## Towards 300+

The structure supports varieties (e.g. Egyptian and Moroccan Arabic, Cantonese and Hokkien
are already separate entries with their own codes). Growing further means adding sourced
entries, for example from published phrasebooks or speaker review. Don't pad the count.
