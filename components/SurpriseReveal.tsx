"use client";

import { useRef } from "react";
import type { SurprisePayload } from "@/lib/message";
import { CloseIcon } from "./icons";
import { useDialogFocus } from "./useDialogFocus";

interface Props {
  open: boolean;
  onClose: () => void;
  surprise: SurprisePayload;
  returnFocus: React.RefObject<HTMLButtonElement | null>;
}

/** Modal reveal of the personal message. */
export function SurpriseReveal({ open, onClose, surprise, returnFocus }: Props) {
  const dialog = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useDialogFocus(open, dialog, onClose, { modal: true, initialFocus: heading, returnFocus });

  if (!open) return null;
  return (
    <div className="reveal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={dialog} className="reveal" role="dialog" aria-modal="true" aria-labelledby="reveal-title">
        <button type="button" className="icon-btn icon-btn--small reveal__close" onClick={onClose} aria-label="Close surprise">
          <CloseIcon />
        </button>
        <h2 id="reveal-title" ref={heading} tabIndex={-1} className="reveal__title">
          For {surprise.recipient}
        </h2>
        <div className="reveal__body">
          {surprise.paragraphs.map((para, i) => (
            <p key={i} style={{ animationDelay: `${0.5 + i * 0.35}s` }}>{para}</p>
          ))}
        </div>
        <p className="reveal__signature" style={{ animationDelay: `${0.6 + surprise.paragraphs.length * 0.35}s` }}>
          — {surprise.sender}
        </p>
        <button type="button" className="text-btn reveal__back" onClick={onClose}>Back to the heart</button>
      </div>
    </div>
  );
}
