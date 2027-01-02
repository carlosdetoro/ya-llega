"use client";

import { useEffect, useRef } from "react";

/**
 * Says what the star just did, right under it, and how to undo it. It stays until you leave the
 * stop (no timer): there is no hurry to read it.
 */
export function FavouriteNotice({
  children,
  onEdit,
  onUndo,
}: {
  children: string;
  onEdit?: () => void;
  onUndo: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // On small phones the half-open panel would cut it off.
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest" });
  }, []);
  const action = "min-h-[44px] shrink-0 rounded-full px-1.5 text-[14px] font-semibold text-accent";
  return (
    <div ref={ref} className="mt-2.5 flex scroll-mb-4 short:mt-1.5 flex-wrap items-center rounded-[22px] bg-accent-soft pl-2.5 pr-1">
      <span className="flex min-h-[44px] max-w-full flex-1 items-center gap-1.5 whitespace-nowrap text-[14px] font-semibold text-ink">
        {/* Narrow and low: without the tick it all fits on one line, and the first bus stays in view. */}
        <span aria-hidden className="short:max-[389px]:hidden grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-accent text-on-accent">
          <svg width="11" height="11" viewBox="0 0 24 24">
            <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <span className="min-w-0 truncate">{children}</span>
      </span>
      <span className="ml-auto flex">
        {onEdit && (
          <button type="button" onClick={onEdit} className={action}>
            Personalizar
          </button>
        )}
        <button type="button" onClick={onUndo} className={action}>
          Deshacer
        </button>
      </span>
    </div>
  );
}
