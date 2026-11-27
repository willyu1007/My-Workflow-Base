"use client";

import { useEffect, useState, type ReactElement } from "react";

/**
 * Establishes an empty polite live region on initial mount and populates the
 * loading status after commit so screen readers reliably announce it (ARIA22).
 */
export function LoadingAnnouncement({ text }: { readonly text: string }): ReactElement {
  const [announced, setAnnounced] = useState(false);
  useEffect(() => {
    setAnnounced(true);
  }, []);
  return (
    <span className="wb-sr-only" role="status" aria-live="polite">
      {announced ? text : ""}
    </span>
  );
}
