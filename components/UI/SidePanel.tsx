"use client";

import { useEffect, useState } from "react";
import { useCityStore } from "@/store/cityStore";
import { fetchFileHistory } from "@/lib/github";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function SidePanel({ owner, repo }: { owner: string; repo: string }) {
  const selected = useCityStore((s) => s.selected);
  const setSelected = useCityStore((s) => s.setSelected);
  const fileHistories = useCityStore((s) => s.fileHistories);
  const setFileHistory = useCityStore((s) => s.setFileHistory);
  const [loadError, setLoadError] = useState<string | null>(null);

  const path = selected?.data.path;
  const history = path ? fileHistories[path] : undefined;

  // Commit details are lazy-loaded only when a building is clicked.
  useEffect(() => {
    if (!path || fileHistories[path]) return;
    setLoadError(null);
    let cancelled = false;
    fetchFileHistory({ owner, repo }, path)
      .then((commits) => {
        if (!cancelled) setFileHistory(path, commits);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.message ?? "Failed to load history");
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, owner, repo]);

  if (!selected) return null;
  const { data } = selected;

  return (
    <aside className="fixed right-0 top-0 z-30 flex h-full w-[min(380px,90vw)] flex-col border-l border-white/10 bg-panel shadow-2xl backdrop-blur-md">
      <div className="border-b border-white/10 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="inline-block h-3 w-3 shrink-0 rounded-sm"
                style={{ backgroundColor: selected.color }}
              />
              <h2 className="truncate font-mono text-sm font-bold text-white">
                {data.name}
              </h2>
            </div>
            <p className="mt-1 break-all font-mono text-[11px] text-white/50">
              {data.path}
            </p>
          </div>
          <button
            onClick={() => setSelected(null)}
            className="rounded-md px-2 py-1 text-white/60 hover:bg-white/10 hover:text-white"
            aria-label="Close panel"
          >
            ✕
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-white/70">
          <span>{data.commitCount} commits in city</span>
          <span>~{data.loc} LOC</span>
          {data.deleted && (
            <span className="text-amber-300/90">
              demolished {data.deletionCommit ? formatDate(data.deletionCommit.date) : ""}
            </span>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-widest text-white/40">
          Commit history
        </h3>
        {loadError && <p className="text-xs text-red-400">{loadError}</p>}
        {!history && !loadError && (
          <p className="animate-pulse text-xs text-white/50">Loading history…</p>
        )}
        {history && history.length === 0 && (
          <p className="text-xs text-white/50">No commits found for this path.</p>
        )}
        <ol className="space-y-3">
          {history?.map((commit) => (
            <li key={commit.sha} className="border-l-2 border-white/10 pl-3">
              <p className="text-xs leading-snug text-white/90">{commit.message}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-white/45">
                {commit.avatarUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={commit.avatarUrl}
                    alt=""
                    className="h-3.5 w-3.5 rounded-full"
                  />
                )}
                <span className="font-mono">{commit.author}</span>
                <span>·</span>
                <span>{formatDate(commit.date)}</span>
                <span>·</span>
                <a
                  href={`https://github.com/${owner}/${repo}/commit/${commit.sha}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-sky-300/80 hover:underline"
                >
                  {commit.sha.slice(0, 7)}
                </a>
              </p>
            </li>
          ))}
        </ol>
      </div>
    </aside>
  );
}
