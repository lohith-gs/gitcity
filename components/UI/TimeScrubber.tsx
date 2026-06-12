"use client";

import { useCityStore } from "@/store/cityStore";

export default function TimeScrubber() {
  const city = useCityStore((s) => s.city);
  const currentTime = useCityStore((s) => s.currentTime);
  const setCurrentTime = useCityStore((s) => s.setCurrentTime);

  if (!city) return null;

  const min = Date.parse(city.minDate);
  const max = Date.parse(city.maxDate);
  if (!(max > min)) return null;

  const value = currentTime === Infinity ? max : currentTime;
  const atEnd = value >= max;

  return (
    <div className="pointer-events-auto fixed bottom-6 left-1/2 z-30 w-[min(560px,90vw)] -translate-x-1/2 rounded-xl border border-white/10 bg-panel px-4 py-3 shadow-lg backdrop-blur">
      <div className="mb-1.5 flex items-center justify-between text-[11px] text-white/50">
        <span>{new Date(min).toLocaleDateString()}</span>
        <span className="font-mono text-xs text-white/90">
          {atEnd
            ? "Today"
            : new Date(value).toLocaleDateString(undefined, {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
        </span>
        <span>{new Date(max).toLocaleDateString()}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={Math.max(3600_000, Math.floor((max - min) / 500))}
        value={value}
        onChange={(e) => {
          const v = Number(e.target.value);
          setCurrentTime(v >= max ? Infinity : v);
        }}
        className="w-full accent-sky-400"
        aria-label="City timeline"
      />
      {currentTime !== Infinity && (
        <button
          onClick={() => setCurrentTime(Infinity)}
          className="mt-1 text-[11px] text-sky-300 hover:underline"
        >
          jump to present →
        </button>
      )}
    </div>
  );
}
