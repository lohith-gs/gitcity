import type {
  BuildingData,
  CityData,
  CityLayout,
  PlacedBuilding,
  PlacedDistrict,
  Road,
} from "@/types";

// Neon night palette — a cohesive cool family (blues, purples, pinks, greens)
// so the city glows in harmony instead of a rainbow.
export const FILE_COLORS: Record<string, string> = {
  tsx: "#00d4ff",
  jsx: "#00d4ff",
  ts: "#b44aff",
  mts: "#b44aff",
  css: "#ff2ec4",
  scss: "#ff2ec4",
  sass: "#ff2ec4",
  less: "#ff2ec4",
  json: "#c6ff4d",
  md: "#39ff8e",
  mdx: "#39ff8e",
  js: "#5b8cff",
  mjs: "#5b8cff",
  cjs: "#5b8cff",
  swift: "#4da6ff",
  py: "#00ffc8",
  go: "#00e5ff",
  rs: "#ff5ca8",
  c: "#7cc4ff",
  h: "#7cc4ff",
  cpp: "#3a7bff",
  hpp: "#3a7bff",
  cc: "#3a7bff",
  java: "#ff4d8d",
  kt: "#c77dff",
  rb: "#ff4d88",
  php: "#8e9bff",
  html: "#ff6e9c",
  vue: "#2effa6",
  svelte: "#ff4f7b",
  yml: "#62ffa0",
  yaml: "#62ffa0",
  toml: "#62ffa0",
  sh: "#a4f542",
  bash: "#a4f542",
  sql: "#2e9cff",
  proto: "#d65aff",
};
export const DEFAULT_COLOR = "#6b9fff";

export function colorForExt(ext: string): string {
  return FILE_COLORS[ext] ?? DEFAULT_COLOR;
}

/** Commit count -> height. Huts (1-2), small (3-5), mid-rise (6-10), skyscraper (10+). */
export function heightForCommits(commits: number): number {
  if (commits <= 2) return 0.8 + commits * 0.3;
  if (commits <= 5) return 2.2 + (commits - 3) * 0.7;
  if (commits <= 10) return 4.8 + (commits - 6) * 0.9;
  return 9.5 + Math.min(18, Math.pow(commits - 10, 0.75) * 1.4);
}

/** Lines of code -> footprint side length. */
export function footprintForLoc(loc: number): number {
  return 0.9 + Math.min(3.2, Math.log10(loc + 1) * 1.15);
}

const BUILDING_GAP = 0.55;
const DISTRICT_PADDING = 1.4;
const DISTRICT_MARGIN = 2.2; // street width between districts
export const PLAZA_SIZE = 9; // central Times Square plaza

// Deterministic per-path jitter so layouts are stable across reloads.
function jitter(path: string, salt: number): number {
  let h = salt;
  for (let i = 0; i < path.length; i++) {
    h = (h * 31 + path.charCodeAt(i)) | 0;
  }
  return ((h >>> 8) % 1000) / 1000; // 0..1
}

interface Rect {
  x: number; // center
  z: number;
  width: number;
  depth: number;
}

function overlaps(a: Rect, b: Rect, margin: number): boolean {
  return (
    Math.abs(a.x - b.x) * 2 < a.width + b.width + margin &&
    Math.abs(a.z - b.z) * 2 < a.depth + b.depth + margin
  );
}

/** Liang-Barsky: does the segment pass through the (inflated) rect? */
function segmentHitsRect(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  rect: Rect,
  margin: number,
): boolean {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const xmin = rect.x - rect.width / 2 - margin;
  const xmax = rect.x + rect.width / 2 + margin;
  const zmin = rect.z - rect.depth / 2 - margin;
  const zmax = rect.z + rect.depth / 2 + margin;
  let t0 = 0;
  let t1 = 1;
  const clip = (p: number, q: number): boolean => {
    if (p === 0) return q >= 0;
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
    return true;
  };
  return (
    clip(-dx, x1 - xmin) &&
    clip(dx, xmax - x1) &&
    clip(-dz, z1 - zmin) &&
    clip(dz, zmax - z1) &&
    t1 > t0
  );
}

/**
 * Walks an Archimedean spiral from the origin and returns the first position
 * where the rect doesn't collide with anything placed so far. Oldest districts
 * are placed first, so they end up at the center and newer ones ring outward.
 */
function placeOnSpiral(rect: Rect, placed: Rect[]): Rect {
  const step = 0.7;
  for (let t = 0; t < 4000; t++) {
    const angle = t * 0.35;
    const radius = step * angle * 0.35;
    const candidate: Rect = {
      ...rect,
      x: Math.cos(angle) * radius,
      z: Math.sin(angle) * radius,
    };
    if (!placed.some((p) => overlaps(candidate, p, DISTRICT_MARGIN))) {
      return candidate;
    }
  }
  // Fallback: drop it far outside the city.
  const r = placed.reduce(
    (max, p) => Math.max(max, Math.hypot(p.x, p.z) + Math.max(p.width, p.depth)),
    0,
  );
  return { ...rect, x: r + rect.width, z: 0 };
}

interface LocalSpot {
  building: BuildingData;
  dx: number;
  dz: number;
  width: number;
  depth: number;
}

/** Lays the district's buildings on a near-square grid; returns spots + district size. */
function layoutDistrict(buildings: BuildingData[]): {
  spots: LocalSpot[];
  width: number;
  depth: number;
} {
  const sorted = [...buildings].sort((a, b) =>
    a.firstCommitDate.localeCompare(b.firstCommitDate),
  );
  const cells = sorted.map((b) => {
    const side = footprintForLoc(b.loc);
    return { building: b, side };
  });
  const columns = Math.max(1, Math.ceil(Math.sqrt(cells.length)));
  const rows = Math.ceil(cells.length / columns);

  // Column widths / row depths sized to the largest building they contain.
  const colWidths = new Array<number>(columns).fill(0);
  const rowDepths = new Array<number>(rows).fill(0);
  cells.forEach((cell, i) => {
    const col = i % columns;
    const row = Math.floor(i / columns);
    colWidths[col] = Math.max(colWidths[col], cell.side);
    rowDepths[row] = Math.max(rowDepths[row], cell.side);
  });

  const width =
    colWidths.reduce((a, b) => a + b, 0) +
    BUILDING_GAP * (columns - 1) +
    DISTRICT_PADDING * 2;
  const depth =
    rowDepths.reduce((a, b) => a + b, 0) +
    BUILDING_GAP * (rows - 1) +
    DISTRICT_PADDING * 2;

  const spots: LocalSpot[] = [];
  let z = -depth / 2 + DISTRICT_PADDING;
  cells.forEach((cell, i) => {
    const col = i % columns;
    const row = Math.floor(i / columns);
    if (col === 0 && row > 0) z += rowDepths[row - 1] + BUILDING_GAP;
    let x = -width / 2 + DISTRICT_PADDING;
    for (let c = 0; c < col; c++) x += colWidths[c] + BUILDING_GAP;
    const wob = (jitter(cell.building.path, 7) - 0.5) * 0.3;
    spots.push({
      building: cell.building,
      dx: x + colWidths[col] / 2 + wob,
      dz: z + rowDepths[row] / 2 + wob,
      width: cell.side,
      depth: cell.side * (0.85 + jitter(cell.building.path, 13) * 0.3),
    });
  });

  return { spots, width, depth };
}

export function buildCityLayout(city: CityData): CityLayout {
  const byDistrict = new Map<string, BuildingData[]>();
  for (const building of city.buildings) {
    const list = byDistrict.get(building.dir) ?? [];
    list.push(building);
    byDistrict.set(building.dir, list);
  }

  // Oldest districts first -> they claim the city center.
  const districts = [...byDistrict.entries()]
    .map(([path, buildings]) => ({
      path,
      buildings,
      foundedDate: buildings.reduce(
        (min, b) => (b.firstCommitDate < min ? b.firstCommitDate : min),
        buildings[0].firstCommitDate,
      ),
    }))
    .sort(
      (a, b) =>
        a.foundedDate.localeCompare(b.foundedDate) ||
        a.path.localeCompare(b.path),
    );

  // The plaza claims the origin; the oldest district rings it instead.
  const plazaRect: Rect = { x: 0, z: 0, width: PLAZA_SIZE, depth: PLAZA_SIZE };
  const placedRects: Rect[] = [];
  const placedDistricts: PlacedDistrict[] = [];
  const placedBuildings: PlacedBuilding[] = [];

  districts.forEach((district, districtIndex) => {
    const { spots, width, depth } = layoutDistrict(district.buildings);
    const rect = placeOnSpiral({ x: 0, z: 0, width, depth }, [plazaRect, ...placedRects]);
    placedRects.push(rect);
    placedDistricts.push({
      path: district.path,
      x: rect.x,
      z: rect.z,
      width,
      depth,
      foundedDate: district.foundedDate,
    });
    for (const spot of spots) {
      placedBuildings.push({
        data: spot.building,
        x: rect.x + spot.dx,
        z: rect.z + spot.dz,
        width: spot.width,
        depth: spot.depth,
        height: heightForCommits(spot.building.commitCount),
        color: colorForExt(spot.building.ext),
        riseOrder: 0, // assigned below
        districtIndex,
      });
    }
  });

  // Streets: each new district paves a road to the nearest older one, so the
  // network grows out from downtown. Segments are clipped to the district
  // edges (plus the sidewalk) so cars drive between blocks, not through them.
  const exitDistance = (rect: Rect, dx: number, dz: number): number => {
    let t = Infinity;
    if (dx !== 0) t = Math.min(t, ((dx > 0 ? rect.width : -rect.width) / 2) / dx);
    if (dz !== 0) t = Math.min(t, ((dz > 0 ? rect.depth : -rect.depth) / 2) / dz);
    return Number.isFinite(t) ? Math.max(0, t) : 0;
  };

  const roads: Road[] = [];
  const SIDEWALK = 0.45;
  const ROAD_MARGIN = 0.15;

  const addRoad = (x1: number, z1: number, x2: number, z2: number) => {
    if (Math.hypot(x2 - x1, z2 - z1) > 0.8) roads.push({ x1, z1, x2, z2 });
  };
  /** True when the segment doesn't cut through any district block or the plaza. */
  const clearOf = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    ignore: Rect[],
  ): boolean =>
    [plazaRect, ...placedRects].every(
      (rect) =>
        ignore.includes(rect) ||
        !segmentHitsRect(x1, z1, x2, z2, rect, ROAD_MARGIN),
    );

  /** Straight edge-to-edge segment between districts i and j, or null. */
  const straightRoad = (i: number, j: number) => {
    const a = placedDistricts[i];
    const b = placedDistricts[j];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (length === 0) return null;
    const dx = (b.x - a.x) / length;
    const dz = (b.z - a.z) / length;
    const tStart = exitDistance(placedRects[i], dx, dz) + SIDEWALK;
    const tEnd = length - exitDistance(placedRects[j], -dx, -dz) - SIDEWALK;
    if (tEnd - tStart < 0.8) return null; // blocks touch — the gap is the street
    return {
      x1: a.x + dx * tStart,
      z1: a.z + dz * tStart,
      x2: a.x + dx * tEnd,
      z2: a.z + dz * tEnd,
    };
  };

  // 1. Ring road around the Times Square plaza.
  const ringR = PLAZA_SIZE / 2 + 1.15;
  roads.push(
    { x1: -ringR, z1: -ringR, x2: ringR, z2: -ringR, width: 1.4 },
    { x1: ringR, z1: -ringR, x2: ringR, z2: ringR, width: 1.4 },
    { x1: ringR, z1: ringR, x2: -ringR, z2: ringR, width: 1.4 },
    { x1: -ringR, z1: ringR, x2: -ringR, z2: -ringR, width: 1.4 },
  );

  // 2. Corridor streets: pave the gap between every pair of facing blocks
  //    (plaza included), so streets hug the blocks like a real grid.
  const MAX_STREET_GAP = 5;
  const MIN_FRONTAGE = 2.2;
  const blocks: Rect[] = [plazaRect, ...placedRects];
  const connected = new Set<number>(); // district indices with a street
  for (let i = 0; i < blocks.length; i++) {
    for (let j = i + 1; j < blocks.length; j++) {
      const a = blocks[i];
      const b = blocks[j];
      // vertical street in an x-gap
      const [L, R] = a.x <= b.x ? [a, b] : [b, a];
      const gapX = R.x - R.width / 2 - (L.x + L.width / 2);
      if (gapX > 0.4 && gapX < MAX_STREET_GAP) {
        const lo = Math.max(L.z - L.depth / 2, R.z - R.depth / 2);
        const hi = Math.min(L.z + L.depth / 2, R.z + R.depth / 2);
        if (hi - lo > MIN_FRONTAGE) {
          roads.push({
            x1: L.x + L.width / 2 + gapX / 2,
            z1: lo - 0.5,
            x2: L.x + L.width / 2 + gapX / 2,
            z2: hi + 0.5,
            width: Math.min(1.5, Math.max(0.9, gapX * 0.45)),
          });
          if (i > 0) connected.add(i - 1);
          if (j > 0) connected.add(j - 1);
          continue;
        }
      }
      // horizontal street in a z-gap
      const [T, B] = a.z <= b.z ? [a, b] : [b, a];
      const gapZ = B.z - B.depth / 2 - (T.z + T.depth / 2);
      if (gapZ > 0.4 && gapZ < MAX_STREET_GAP) {
        const lo = Math.max(T.x - T.width / 2, B.x - B.width / 2);
        const hi = Math.min(T.x + T.width / 2, B.x + B.width / 2);
        if (hi - lo > MIN_FRONTAGE) {
          roads.push({
            x1: lo - 0.5,
            z1: T.z + T.depth / 2 + gapZ / 2,
            x2: hi + 0.5,
            z2: T.z + T.depth / 2 + gapZ / 2,
            width: Math.min(1.5, Math.max(0.9, gapZ * 0.45)),
          });
          if (i > 0) connected.add(i - 1);
          if (j > 0) connected.add(j - 1);
        }
      }
    }
  }

  // 3. Spur roads for blocks the grid didn't reach (diagonal-only neighbors).
  for (let i = 0; i < placedDistricts.length; i++) {
    if (connected.has(i)) continue;
    const d = placedDistricts[i];
    const candidates = Array.from({ length: placedDistricts.length }, (_, j) => j)
      .filter((j) => j !== i)
      .sort(
        (a, b) =>
          Math.hypot(placedDistricts[a].x - d.x, placedDistricts[a].z - d.z) -
          Math.hypot(placedDistricts[b].x - d.x, placedDistricts[b].z - d.z),
      )
      .slice(0, 4);
    let built = false;
    for (const j of candidates) {
      const straight = straightRoad(i, j);
      if (
        straight &&
        clearOf(straight.x1, straight.z1, straight.x2, straight.z2, [
          placedRects[i],
          placedRects[j],
        ])
      ) {
        addRoad(straight.x1, straight.z1, straight.x2, straight.z2);
        built = true;
        break;
      }
    }
    if (!built && candidates.length > 0) {
      const straight = straightRoad(i, candidates[0]);
      if (straight) addRoad(straight.x1, straight.z1, straight.x2, straight.z2);
    }
  }

  // Buildings rise in chronological order of their first commit.
  [...placedBuildings]
    .sort((a, b) =>
      a.data.firstCommitDate.localeCompare(b.data.firstCommitDate),
    )
    .forEach((b, i) => {
      b.riseOrder = i;
    });

  const radius = placedRects.reduce(
    (max, r) =>
      Math.max(max, Math.hypot(r.x, r.z) + Math.max(r.width, r.depth) / 2),
    10,
  );

  return {
    buildings: placedBuildings,
    districts: placedDistricts,
    roads,
    plazaSize: PLAZA_SIZE,
    radius,
  };
}
