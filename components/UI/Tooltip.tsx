"use client";

import { useCityStore } from "@/store/cityStore";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function Tooltip() {
  const hovered = useCityStore((s) => s.hovered);
  if (!hovered) return null;

  const { building, x, y } = hovered;
  const { data } = building;

  return (
    <div
      className="pointer-events-none fixed z-40 max-w-xs -translate-y-full rounded-lg border border-white/10 bg-panel px-3 py-2 text-xs text-white shadow-xl backdrop-blur"
      style={{ left: Math.min(x + 14, window.innerWidth - 280), top: y - 10 }}
    >
      <div className="flex items-center gap-2">
        <span
          className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm"
          style={{ backgroundColor: building.color }}
        />
        <span className="truncate font-mono font-semibold">{data.path}</span>
      </div>
      {data.deleted ? (
        <div className="mt-1.5 space-y-0.5 text-white/70">
          <div className="font-semibold text-amber-300/90">⌫ Demolished</div>
          {data.deletionCommit && (
            <>
              <div className="truncate">
                Last commit: “{data.deletionCommit.message}”
              </div>
              <div>Deleted {formatDate(data.deletionCommit.date)}</div>
            </>
          )}
        </div>
      ) : (
        <div className="mt-1.5 space-y-0.5 text-white/70">
          <div>
            {data.commitCount} commit{data.commitCount === 1 ? "" : "s"}
          </div>
          <div>Last modified {formatDate(data.lastCommitDate)}</div>
          {data.contributors.length > 0 && (
            <div className="truncate">
              By {data.contributors.slice(0, 3).join(", ")}
              {data.contributors.length > 3 ? "…" : ""}
            </div>
          )}
        </div>
      )}
      <div className="mt-1 text-[10px] text-white/40">click for full history</div>
    </div>
  );
}
