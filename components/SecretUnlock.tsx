"use client";

import { forwardRef, useState } from "react";
import { StarIcon } from "./icons";

interface Props {
  ready: boolean;
  onOpen: () => void;
}

/**
 * The little star. Dim and inert until the unlock threshold is reached, then it glows.
 * It stays focusable throughout (aria-disabled, not disabled) so tapping early gives a hint.
 */
export const SecretUnlock = forwardRef<HTMLButtonElement, Props>(function SecretUnlock({ ready, onOpen }, ref) {
  const [hint, setHint] = useState("");
  return (
    <>
      <button
        ref={ref}
        type="button"
        className={`secret-star${ready ? " secret-star--ready" : ""}`}
        aria-disabled={!ready}
        aria-label={ready ? "Open your surprise" : "A surprise (not ready yet)"}
        onClick={() => {
          if (ready) {
            setHint("");
            onOpen();
          } else {
            setHint("Not yet — keep watching the heart for a moment.");
            window.setTimeout(() => setHint(""), 3500);
          }
        }}
      >
        <StarIcon />
      </button>
      <p className="secret-hint" role="status">
        {ready ? <span className="sr-only">A surprise is ready. Press the star to open it.</span> : hint}
      </p>
    </>
  );
});
