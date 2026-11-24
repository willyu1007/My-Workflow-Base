import type { ReactElement, ReactNode } from "react";

export interface SurfaceCardProps {
  /** Optional card heading rendered in the subtle sunken header band. */
  readonly title?: ReactNode;
  /** Optional quiet one-line helper description beneath `title`. */
  readonly desc?: ReactNode;
  /** Optional right-aligned count or action controls in the header band. */
  readonly trailing?: ReactNode;
  /** When true, removes inner body padding so lists or tables sit flush edge-to-edge. */
  readonly flush?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}

/**
 * Framed L1 Pure Zinc surface container with an optional sunken header strip.
 * Used for structured detail sections, permission matrices, and profile cards.
 */
export function SurfaceCard({
  title,
  desc,
  trailing,
  flush = false,
  className,
  children,
}: SurfaceCardProps): ReactElement {
  const hasHead = title !== undefined || desc !== undefined || trailing !== undefined;
  return (
    <section className={className ? `wb-surface-card ${className}` : "wb-surface-card"}>
      {hasHead && (
        <header className="wb-surface-card__head">
          <div className="wb-surface-card__title-wrap">
            {title !== undefined && <h2 className="wb-surface-card__title">{title}</h2>}
            {desc !== undefined && <p className="wb-surface-card__desc">{desc}</p>}
          </div>
          {trailing !== undefined && <div className="wb-surface-card__trailing">{trailing}</div>}
        </header>
      )}
      <div className={flush ? "wb-surface-card__body wb-surface-card__body--flush" : "wb-surface-card__body"}>
        {children}
      </div>
    </section>
  );
}
