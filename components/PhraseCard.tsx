"use client";

import type { ClientEntry } from "@/lib/translations/client";
import { CloseIcon } from "./icons";

/** Small, restrained card describing the selected phrase. Announced politely. */
export function PhraseCard({ entry, onClose }: { entry: ClientEntry | null; onClose: () => void }) {
  return (
    <div className="phrase-card-region" aria-live="polite" aria-atomic="true">
      {entry && (
        <div className="phrase-card">
          <p className="phrase-card__phrase" lang={entry.languageCode} dir={entry.direction}>{entry.phrase}</p>
          {entry.romanization && <p className="phrase-card__roman">{entry.romanization}</p>}
          <p className="phrase-card__meta">
            {entry.languageName} — means “I love you”
            {entry.translationStatus === "needs-review" && <span className="badge">needs review</span>}
          </p>
          {entry.notes && <p className="phrase-card__notes">{entry.notes}</p>}
          <button type="button" className="icon-btn icon-btn--small phrase-card__close" onClick={onClose} aria-label="Dismiss phrase details">
            <CloseIcon />
          </button>
        </div>
      )}
    </div>
  );
}
