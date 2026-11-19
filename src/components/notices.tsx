"use client";

import Link from "next/link";
import { isCurrent, rangeCopy, type ServiceNotice } from "@/lib/notices";
import { useApi } from "./use-api";
import { useTransit } from "./transit-context";

/** All notices, and the disruptions that are current (or upcoming). */
export function useNotices() {
  const res = useApi<ServiceNotice[]>("notices");
  const all = res.data ?? [];
  return { ...res, all, current: all.filter((n) => isCurrent(n)) };
}

function WarnIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden className="mt-px shrink-0">
      <path d="M12 4l9 16H3z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M12 10v4.5M12 17.5v.1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * A current disruption on these lines, as a band on the line or stop card. Links to the full
 * notice. Nothing when there is none: the band only appears when it matters.
 */
export function NoticeBanner({ lineIds }: { lineIds: string[] }) {
  const { current } = useNotices();
  const { lineById } = useTransit();
  const codes = new Set(lineIds.map((id) => lineById.get(id)?.code).filter((c): c is string => !!c));
  const hits = current.filter((n) => n.lines.some((c) => codes.has(c)));
  if (hits.length === 0) return null;
  return (
    <div className="mt-3 space-y-2">
      {hits.slice(0, 2).map((n) => (
        <Link
          key={n.id}
          href={`/avisos#aviso-${n.id}`}
          className="flex gap-2.5 rounded-[var(--radius-m)] bg-amber-soft px-3.5 py-3 text-amber"
        >
          <WarnIcon />
          <span className="min-w-0 text-[14px] leading-snug">
            <span className="block font-semibold">
              Aviso{rangeCopy(n) ? ` · ${rangeCopy(n)}` : ""}
            </span>
            <span className="block">{n.summary || n.title}</span>
            <span className="mt-0.5 block font-medium underline underline-offset-2">Ver el aviso</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
