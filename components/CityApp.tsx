"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import { useCityStore } from "@/store/cityStore";
import { fetchCityData } from "@/lib/github";
import { buildCityLayout } from "@/lib/layout";
import TopBar from "@/components/UI/TopBar";
import Tooltip from "@/components/UI/Tooltip";
import TimeScrubber from "@/components/UI/TimeScrubber";
import SidePanel from "@/components/UI/SidePanel";
import LoadingOverlay from "@/components/UI/LoadingOverlay";
import Notices from "@/components/UI/Notices";
import Legend from "@/components/UI/Legend";
import CreatorCredit from "@/components/UI/CreatorCredit";
import { CREATOR } from "@/lib/creator";

// Three.js can only render client-side.
const CityScene = dynamic(() => import("@/components/City/CityScene"), {
  ssr: false,
});

export default function CityApp({ owner, repo }: { owner: string; repo: string }) {
  const status = useCityStore((s) => s.status);
  const layout = useCityStore((s) => s.layout);

  useEffect(() => {
    const store = useCityStore.getState();
    store.setLoading("Surveying the land…");
    let cancelled = false;

    fetchCityData({ owner, repo }, (msg) => {
      if (!cancelled) useCityStore.getState().setProgress(msg);
    })
      .then((city) => {
        if (cancelled) return;
        const cityLayout = buildCityLayout(city);
        useCityStore.getState().setCity(city, cityLayout);
      })
      .catch((err) => {
        if (!cancelled) {
          useCityStore.getState().setError(err.message ?? "Something went wrong.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [owner, repo]);

  return (
    <main className="h-screen w-screen overflow-hidden bg-night">
      {status === "ready" && layout && <CityScene layout={layout} />}
      <LoadingOverlay />
      {status === "ready" && (
        <>
          <TopBar owner={owner} repo={repo} />
          <Legend />
          <Notices />
          <Tooltip />
          <TimeScrubber />
          <SidePanel owner={owner} repo={repo} />
          <div className="pointer-events-none fixed bottom-6 left-4 z-30 rounded-lg border border-white/10 bg-panel px-3 py-1.5 text-[10px] text-white/50 shadow-lg backdrop-blur">
            drag to move · shift + drag to rotate · scroll to zoom
          </div>
          <div className="fixed bottom-6 right-4 z-30 flex items-center gap-2 rounded-lg border border-white/10 bg-panel px-3 py-1.5 text-[10px] text-white/50 shadow-lg backdrop-blur">
            <span className="text-white/40">by {CREATOR.name}</span>
            <CreatorCredit variant="inline" />
          </div>
        </>
      )}
    </main>
  );
}
