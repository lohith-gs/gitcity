"use client";

import { useMemo, useState } from "react";
import { useCityStore } from "@/store/cityStore";
import { colorForExt, DEFAULT_COLOR } from "@/lib/layout";

const TIERS = [
  { label: "House", detail: "1–2 commits" },
  { label: "Low-rise shop", detail: "3–5 commits" },
  { label: "Mid-rise + name board", detail: "6–10 commits" },
  { label: "Skyscraper", detail: "10+ commits" },
];

/** Collapsible cheat-sheet for what the city means. */
export default function Legend() {
  const [open, setOpen] = useState(false);
  const city = useCityStore((s) => s.city);

  // Most common file types in this city, with their colors.
  const types = useMemo(() => {
    if (!city) return [];
    const counts = new Map<string, number>();
    for (const b of city.buildings) {
      const key = b.ext || "other";
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([ext, count]) => ({
        ext,
        count,
        color: ext === "other" ? DEFAULT_COLOR : colorForExt(ext),
      }));
  }, [city]);

  if (!city) return null;

  return (
    <div className="pointer-events-auto fixed right-4 top-[4.5rem] z-30 w-64">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-panel px-4 py-2.5 text-xs text-white/80 shadow-lg backdrop-blur transition hover:text-white"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2">
          <span>🗺️</span>
          <span className="font-semibold">Legend</span>
        </span>
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`h-4 w-4 text-white/60 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        >
          <path d="M5 8l5 5 5-5" />
        </svg>
      </button>

      {open && (
        <div className="mt-1.5 max-h-[60vh] overflow-y-auto rounded-xl border border-white/10 bg-panel p-3 text-[11px] leading-relaxed text-white/75 shadow-lg backdrop-blur">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-white/40">
            Building = file · size = commits
          </p>
          <ul className="mb-3 space-y-1">
            {TIERS.map((tier, i) => (
              <li key={tier.label} className="flex items-center gap-2">
                <span
                  className="inline-block w-2 rounded-sm bg-white/50"
                  style={{ height: 4 + i * 4 }}
                />
                <span className="text-white/90">{tier.label}</span>
                <span className="ml-auto text-white/45">{tier.detail}</span>
              </li>
            ))}
          </ul>

          <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-white/40">
            Color = file type
          </p>
          <ul className="mb-3 grid grid-cols-2 gap-x-3 gap-y-1">
            {types.map((t) => (
              <li key={t.ext} className="flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: t.color }}
                />
                <span className="truncate font-mono">
                  {t.ext === "other" ? "other" : `.${t.ext}`}
                </span>
                <span className="ml-auto text-white/40">{t.count}</span>
              </li>
            ))}
          </ul>

          <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-white/40">
            Landmarks
          </p>
          <ul className="space-y-1">
            <li className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm bg-[#ffd60a]" />
              <span>Fenced site = deleted file</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm bg-white/60" />
              <span>Rooftop board = file name</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm bg-[#39ff8e]/70" />
              <span>District = folder</span>
            </li>
          </ul>

          <p className="mt-3 border-t border-white/10 pt-2 text-[10px] text-white/40">
            Hover a building for details · click for its commit history
          </p>
        </div>
      )}
    </div>
  );
}
