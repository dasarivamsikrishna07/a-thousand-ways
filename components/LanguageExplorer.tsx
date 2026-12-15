"use client";

import { useDeferredValue, useMemo, useRef, useState } from "react";
import { searchEntries, type ClientEntry } from "@/lib/translations/client";
import { CloseIcon } from "./icons";
import { useDialogFocus } from "./useDialogFocus";

interface Props {
  open: boolean;
  onClose: () => void;
  entries: ClientEntry[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Entries this device has no font for (shown with a note). */
  missingFont: Set<string>;
  attribution: string;
  returnFocus: React.RefObject<HTMLButtonElement | null>;
}

/**
 * Non-modal side sheet listing every phrase. The animation keeps running behind it.
 */
export function LanguageExplorer({ open, onClose, entries, selectedId, onSelect, missingFont, attribution, returnFocus }: Props) {
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const results = useMemo(() => searchEntries(entries, deferred), [entries, deferred]);
  const panel = useRef<HTMLElement>(null);
  const search = useRef<HTMLInputElement>(null);
  useDialogFocus(open, panel, onClose, { modal: false, initialFocus: search, returnFocus });

  if (!open) return null;
  return (
    <aside ref={panel} id="language-explorer" className="explorer" aria-labelledby="explorer-title">
      <header className="explorer__head">
        <h2 id="explorer-title">{entries.length} ways to say it</h2>
        <button type="button" className="icon-btn icon-btn--small" onClick={onClose} aria-label="Close language list">
          <CloseIcon />
        </button>
      </header>
      <label className="explorer__search">
        <span className="sr-only">Search languages</span>
        <input ref={search} type="search" placeholder="Search a language or phrase…" value={query}
          onChange={(e) => setQuery(e.target.value)} autoComplete="off" spellCheck={false} />
      </label>
      <p className="explorer__count" aria-live="polite">
        {deferred ? `${results.length} of ${entries.length} match` : "Tap a phrase to find it in the heart."}
      </p>
      <ul className="explorer__list">
        {results.map((e) => (
          <li key={e.id}>
            <button type="button" className="phrase-row" aria-pressed={selectedId === e.id} onClick={() => onSelect(e.id)}>
              <span className="phrase-row__phrase" lang={e.languageCode} dir={e.direction}>{e.phrase}</span>
              {e.romanization && <span className="phrase-row__roman">{e.romanization}</span>}
              <span className="phrase-row__lang">
                {e.languageName}
                {e.nativeLanguageName && e.nativeLanguageName !== e.languageName && (
                  <> · <span lang={e.languageCode}>{e.nativeLanguageName}</span></>
                )}
                {e.translationStatus === "needs-review" && <span className="badge">needs review</span>}
                {missingFont.has(e.id) && <span className="badge badge--muted">no font on this device</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="explorer__credit">{attribution}</p>
    </aside>
  );
}
