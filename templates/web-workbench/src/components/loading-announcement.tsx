"use client";

import { useEffect, useState, type ReactElement } from "react";

/** Mounts empty polite live region before populating status (ARIA22). */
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
