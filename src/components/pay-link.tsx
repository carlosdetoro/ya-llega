"use client";

import Link from "next/link";

/** The way to "Pagar y recargar", where a visitor would look for it (lines, network, search). */
export function PayLink({ className = "", keepFocus = false }: { className?: string; keepFocus?: boolean }) {
  return (
    <Link
      href="/pagar"
      // In the search panel, a tap must not blur the field first (that closes the panel).
      onMouseDown={keepFocus ? (e) => e.preventDefault() : undefined}
      className={`list-card flex min-h-[52px] items-center justify-between gap-3 px-4 py-3 text-[15px] font-medium ${className}`}>
      <span>
        Pagar y recargar
        <span className="block text-[13px] font-normal text-ink-3">Tarjeta, bonobús y dónde recargarlo</span>
      </span>
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden className="shrink-0">
        <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      </svg>
    </Link>
  );
}
