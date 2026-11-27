"use client";

import Link from "next/link";
import { PayLink } from "@/components/pay-link";
import { useTransit } from "@/components/transit-context";
import { ErrorNote, LineBadge, Skeleton } from "@/components/ui";
import type { BusLine } from "@/lib/domain";
import { LineStatus } from "@/components/line-status";
import { lineHref } from "@/lib/routes";

export default function LinesPage() {
  const { network, networkError, vehicles, favourites } = useTransit();
  if (networkError && !network) return <ErrorNote>{networkError}</ErrorNote>;
  if (!network) return <Skeleton rows={8} />;

  const live = new Map<string, number>();
  for (const v of vehicles) if (v.state === "live") live.set(v.lineId, (live.get(v.lineId) ?? 0) + 1);
  const ordered = [
    ...network.lines.filter((l) => favourites.lines.includes(l.id)),
    ...network.lines.filter((l) => !favourites.lines.includes(l.id)),
  ];

  const row = (l: BusLine) => {
    const stops = new Set(l.directions.flatMap((d) => d.stopIds)).size;
    const n = live.get(l.id) ?? 0;
    return (
      <li key={l.id}>
        <Link href={lineHref(l.id)} className="flex min-h-[60px] items-start gap-3 px-3.5 py-3 hover:bg-white/60 active:bg-white/60">
          <LineBadge line={l} size={16} />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium leading-snug">{l.name}</span>
            <span className="tnum mt-0.5 block text-[13px]">
              <LineStatus line={l} />
            </span>
          </span>
          <span className="tnum shrink-0 text-right text-[12px] leading-snug text-ink-3">
            {n > 0 && (
              <span className="block font-medium text-accent">
                {n} {n === 1 ? "bus" : "buses"}
              </span>
            )}
            {stops} paradas
          </span>
        </Link>
      </li>
    );
  };

  const day = ordered.filter((l) => !l.isNight);
  const night = ordered.filter((l) => l.isNight);

  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
        <h1 className="text-[28px] brand-title">Líneas</h1>
        <Link href="/red" className="tap text-[14px] font-medium text-accent">
          Estado de la red
        </Link>
      </div>
      <ul className="list-card">
        {day.map(row)}
      </ul>
      {night.length > 0 && (
        <>
          <h2 className="brand-title mb-2 mt-6 px-1 text-[17px]">Líneas búho (nocturnas)</h2>
          <ul className="list-card">
            {night.map(row)}
          </ul>
        </>
      )}
      <PayLink className="mt-6" />
    </div>
  );
}
