import { create } from "zustand";
import type {
  CityData,
  CityLayout,
  CommitSummary,
  PlacedBuilding,
} from "@/types";

export type LoadStatus = "idle" | "loading" | "ready" | "error";

interface HoverState {
  building: PlacedBuilding;
  x: number; // screen px
  y: number;
}

interface CityStore {
  status: LoadStatus;
  progress: string;
  error: string | null;
  city: CityData | null;
  layout: CityLayout | null;

  hovered: HoverState | null;
  selected: PlacedBuilding | null;
  contributorFilter: string | null; // login, or null for everyone
  /** Scrubber position as a unix ms timestamp; Infinity = "now" (full city). */
  currentTime: number;
  /** Bumped when a new city loads so the rise animation replays. */
  animationKey: number;

  fileHistories: Record<string, CommitSummary[]>;

  setLoading: (progress: string) => void;
  setProgress: (progress: string) => void;
  setCity: (city: CityData, layout: CityLayout) => void;
  setError: (error: string) => void;
  setHovered: (hover: HoverState | null) => void;
  setSelected: (building: PlacedBuilding | null) => void;
  setContributorFilter: (login: string | null) => void;
  setCurrentTime: (time: number) => void;
  setFileHistory: (path: string, commits: CommitSummary[]) => void;
  reset: () => void;
}

export const useCityStore = create<CityStore>((set) => ({
  status: "idle",
  progress: "",
  error: null,
  city: null,
  layout: null,
  hovered: null,
  selected: null,
  contributorFilter: null,
  currentTime: Infinity,
  animationKey: 0,
  fileHistories: {},

  setLoading: (progress) =>
    set({
      status: "loading",
      progress,
      error: null,
      city: null,
      layout: null,
      hovered: null,
      selected: null,
      contributorFilter: null,
      currentTime: Infinity,
      fileHistories: {},
    }),
  setProgress: (progress) => set({ progress }),
  setCity: (city, layout) =>
    set((s) => ({
      status: "ready",
      city,
      layout,
      currentTime: Infinity,
      animationKey: s.animationKey + 1,
    })),
  setError: (error) => set({ status: "error", error }),
  setHovered: (hovered) => set({ hovered }),
  setSelected: (selected) => set({ selected }),
  setContributorFilter: (contributorFilter) => set({ contributorFilter }),
  setCurrentTime: (currentTime) => set({ currentTime }),
  setFileHistory: (path, commits) =>
    set((s) => ({ fileHistories: { ...s.fileHistories, [path]: commits } })),
  reset: () =>
    set({
      status: "idle",
      progress: "",
      error: null,
      city: null,
      layout: null,
      hovered: null,
      selected: null,
      contributorFilter: null,
      currentTime: Infinity,
      fileHistories: {},
    }),
}));
