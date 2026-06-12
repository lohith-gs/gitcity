"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import type { ThreeEvent } from "@react-three/fiber";
import type { PlacedBuilding } from "@/types";
import { useCityStore } from "@/store/cityStore";
import { heightForCommits } from "@/lib/layout";
import { getWindowTexture } from "@/lib/windowTexture";
import { createBoardTexture } from "@/lib/boardTexture";

// Unit box with its base at y=0 so scaling y makes buildings grow upward.
export const unitBox = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
export const unitAntenna = new THREE.CylinderGeometry(0.5, 0.5, 1, 5).translate(
  0,
  0.5,
  0,
);

// Unit gabled roof: 1x1 base, ridge running along z at y=1. Flat-shaded
// triangles, no bottom face (it sits on the walls).
function makeGable(): THREE.BufferGeometry {
  // prettier-ignore
  const verts = [
    // left slope
    -0.5, 0, -0.5,  -0.5, 0, 0.5,   0, 1, 0.5,
    -0.5, 0, -0.5,   0, 1, 0.5,    0, 1, -0.5,
    // right slope
     0.5, 0, 0.5,    0.5, 0, -0.5,  0, 1, -0.5,
     0.5, 0, 0.5,    0, 1, -0.5,   0, 1, 0.5,
    // front gable end (z = +0.5)
    -0.5, 0, 0.5,    0.5, 0, 0.5,   0, 1, 0.5,
    // back gable end (z = -0.5)
     0.5, 0, -0.5,  -0.5, 0, -0.5,  0, 1, -0.5,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}
export const unitGable = makeGable();

// Edge outlines for the neon-wireframe house style.
export const unitBoxEdges = new THREE.EdgesGeometry(unitBox);
export const unitGableEdges = new THREE.EdgesGeometry(unitGable);

// Deterministic per-path 0..1, used for billboard orientation.
function pathRand(path: string, salt: number): number {
  let h = salt * 374761393;
  for (let i = 0; i < path.length; i++) h = (h * 31 + path.charCodeAt(i)) | 0;
  return ((h >>> 8) % 1000) / 1000;
}

export function riseDelay(riseOrder: number, total: number): number {
  const totalDuration = Math.min(8, Math.max(1.5, total * 0.035));
  return total <= 1 ? 0 : (riseOrder / (total - 1)) * totalDuration;
}

/** Height the building should have at scrubber time t (ms, Infinity = now). */
export function targetHeightAt(b: PlacedBuilding, t: number): number {
  if (t === Infinity) return b.height;
  if (Date.parse(b.data.firstCommitDate) > t) return 0;
  if (b.data.commits.length === 0) return b.height;
  const count = b.data.commits.reduce(
    (n, c) => (Date.parse(c.date) <= t ? n + 1 : n),
    0,
  );
  return count === 0 ? 0 : Math.min(b.height, heightForCommits(count));
}

export function useBuildingInteraction(building: PlacedBuilding) {
  const setHovered = useCityStore((s) => s.setHovered);
  const setSelected = useCityStore((s) => s.setSelected);
  const hoveredRef = useRef(false);

  useEffect(
    () => () => {
      // Don't leave a stale tooltip behind if this building unmounts mid-hover.
      if (hoveredRef.current) {
        setHovered(null);
        document.body.style.cursor = "auto";
      }
    },
    [setHovered],
  );

  return {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      hoveredRef.current = true;
      document.body.style.cursor = "pointer";
      setHovered({ building, x: e.clientX, y: e.clientY });
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      if (hoveredRef.current) {
        setHovered({ building, x: e.clientX, y: e.clientY });
      }
    },
    onPointerOut: () => {
      hoveredRef.current = false;
      document.body.style.cursor = "auto";
      setHovered(null);
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      setSelected(building);
    },
  };
}

type Tier = "hut" | "small" | "mid" | "sky";

function tierOf(commits: number): Tier {
  if (commits <= 2) return "hut";
  if (commits <= 5) return "small";
  if (commits <= 10) return "mid";
  return "sky";
}

interface BuildingProps {
  building: PlacedBuilding;
  totalBuildings: number;
  animationKey: number;
}

export default function Building({
  building,
  totalBuildings,
  animationKey,
}: BuildingProps) {
  const group = useRef<THREE.Group>(null);
  const introDone = useRef(false);
  const handlers = useBuildingInteraction(building);

  const contributorFilter = useCityStore((s) => s.contributorFilter);
  const currentTime = useCityStore((s) => s.currentTime);
  const selected = useCityStore((s) => s.selected);

  const dimmed =
    contributorFilter !== null &&
    !building.data.contributors.includes(contributorFilter);
  const isSelected = selected?.data.path === building.data.path;

  const tier = tierOf(building.data.commitCount);
  const { width: w, depth: d, height: h } = building;

  // Materials tinted to the file-type color, one set per building.
  const materials = useMemo(() => {
    const base = new THREE.Color(building.color);
    const trim = base.clone().lerp(new THREE.Color("#0c0f18"), 0.45);
    const common = { flatShading: true, transparent: true, roughness: 0.8, metalness: 0.05 };
    // Walls self-glow in their neon color; bloom picks this up. Keep the
    // darkening light so warm hues don't turn muddy brown.
    const baseMat = new THREE.MeshStandardMaterial({
      ...common,
      color: base.clone().lerp(new THREE.Color("#0c0f18"), 0.22),
      emissive: base,
      emissiveIntensity: 0.55,
    });
    const trimMat = new THREE.MeshStandardMaterial({ ...common, color: trim });
    // Near-black details (doors, chimneys).
    const darkMat = new THREE.MeshStandardMaterial({
      ...common,
      color: base.clone().lerp(new THREE.Color("#06070c"), 0.85),
    });
    // Warm interior light spilling out of hut windows / storefronts.
    const warmMat = new THREE.MeshStandardMaterial({
      ...common,
      color: "#2a2316",
      emissive: new THREE.Color("#ffdf9e"),
      emissiveIntensity: 1.5,
    });
    // Neon signage band wrapped around low-rise rooflines.
    const signMat = new THREE.MeshStandardMaterial({
      ...common,
      color: base.clone().lerp(new THREE.Color("#06070c"), 0.7),
      emissive: base,
      emissiveIntensity: 2.1,
    });
    // Front-yard patch under houses.
    const yardMat =
      tier === "hut"
        ? new THREE.MeshStandardMaterial({ ...common, color: "#13301f", roughness: 1 })
        : null;
    // Neon-wireframe house: near-black faces (offset back so the glowing
    // edge lines never z-fight) + bright outline that bloom turns into neon.
    const faceMat =
      tier === "hut"
        ? new THREE.MeshStandardMaterial({
            ...common,
            color: "#05070e",
            roughness: 1,
            polygonOffset: true,
            polygonOffsetFactor: 2,
            polygonOffsetUnits: 1,
          })
        : null;
    const lineMat =
      tier === "hut"
        ? new THREE.LineBasicMaterial({
            color: base.clone().multiplyScalar(1.6),
            transparent: true,
            toneMapped: false,
          })
        : null;
    let windowMat: THREE.MeshStandardMaterial | null = null;
    if (tier !== "hut") {
      // Dark glass; the window grid glows in the building's neon color.
      const rows = tier === "sky" ? 16 : tier === "mid" ? 8 : 4;
      windowMat = new THREE.MeshStandardMaterial({
        ...common,
        color: base.clone().lerp(new THREE.Color("#10131d"), 0.8),
        emissive: base.clone().lerp(new THREE.Color("#ffffff"), 0.35),
        emissiveIntensity: 1.6,
        emissiveMap: getWindowTexture(rows, tier === "small" ? 5 : 6),
      });
    }
    // Rooftop billboard showing the file name (mid-rises only).
    let boardMat: THREE.MeshStandardMaterial | null = null;
    let boardTex: THREE.CanvasTexture | null = null;
    if (tier === "mid") {
      boardTex = createBoardTexture(building.data.name, building.color);
      boardMat = new THREE.MeshStandardMaterial({
        ...common,
        color: "#070910",
        emissive: new THREE.Color("#ffffff"),
        emissiveIntensity: 0.8,
        emissiveMap: boardTex,
      });
    }
    return { baseMat, trimMat, darkMat, warmMat, signMat, yardMat, faceMat, lineMat, windowMat, boardMat, boardTex };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [building.color, building.data.name, tier]);

  useEffect(
    () => () => {
      Object.values(materials).forEach((m) => m?.dispose());
    },
    [materials],
  );

  // City-load rise animation, replayed per loaded repo. Buildings stay
  // invisible until their turn comes, so the city appears block by block.
  useEffect(() => {
    const g = group.current;
    if (!g) return;
    introDone.current = false;
    g.visible = false;
    g.scale.y = 0.001;
    const tween = gsap.to(g.scale, {
      y: 1,
      duration: 0.7,
      ease: "back.out(1.6)",
      delay: riseDelay(building.riseOrder, totalBuildings),
      onStart: () => {
        g.visible = true;
      },
      onComplete: () => {
        introDone.current = true;
      },
    });
    return () => {
      tween.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animationKey]);

  // Date-range scrubbing: retarget height once the intro is out of the way.
  // Buildings that don't exist yet at the scrubbed date vanish entirely.
  useEffect(() => {
    const g = group.current;
    if (!g || !introDone.current) return;
    const target = targetHeightAt(building, currentTime);
    if (target <= 0) {
      gsap.to(g.scale, {
        y: 0.001,
        duration: 0.25,
        ease: "power2.out",
        overwrite: true,
        onComplete: () => {
          g.visible = false;
        },
      });
    } else {
      g.visible = true;
      gsap.to(g.scale, {
        y: target / building.height,
        duration: 0.25,
        ease: "power2.out",
        overwrite: true,
      });
    }
  }, [currentTime, building]);

  // Contributor filter dim + selection glow (neon brightens when selected).
  useEffect(() => {
    const fade = (
      mat: THREE.MeshStandardMaterial | null,
      normal: number,
      selectedBoost: number,
    ) => {
      if (!mat) return;
      gsap.to(mat, {
        opacity: dimmed ? 0.12 : 1,
        emissiveIntensity: dimmed ? 0.04 : isSelected ? selectedBoost : normal,
        duration: 0.3,
        overwrite: "auto",
      });
    };
    fade(materials.baseMat, 0.55, 1.2);
    fade(materials.warmMat, 1.5, 2.2);
    fade(materials.signMat, 2.1, 3.2);
    fade(materials.windowMat, 1.6, 2.6);
    fade(materials.boardMat, 0.8, 1.4);
    for (const m of [materials.trimMat, materials.darkMat, materials.yardMat, materials.faceMat]) {
      if (m) gsap.to(m, { opacity: dimmed ? 0.12 : 1, duration: 0.3, overwrite: "auto" });
    }
    if (materials.lineMat) {
      // Wireframe houses dim their outline; selection makes it burn brighter.
      gsap.to(materials.lineMat, {
        opacity: dimmed ? 0.1 : 1,
        duration: 0.3,
        overwrite: "auto",
      });
      const boost = isSelected ? 2.6 : 1.6;
      materials.lineMat.color.set(building.color).multiplyScalar(boost);
    }
  }, [dimmed, isSelected, materials, building.color]);

  const { baseMat, trimMat, darkMat, warmMat, signMat, yardMat, faceMat, lineMat, windowMat, boardMat } =
    materials;

  // One solid black part + its glowing outline, for the wireframe houses.
  const neonPart = (
    key: string,
    pos: [number, number, number],
    scl: [number, number, number],
    solid: THREE.BufferGeometry = unitBox,
    edges: THREE.BufferGeometry = unitBoxEdges,
  ) =>
    faceMat && lineMat ? (
      <group key={key} position={pos} scale={scl}>
        <mesh geometry={solid} material={faceMat} castShadow />
        <lineSegments geometry={edges} material={lineMat} />
      </group>
    ) : null;
  // Billboards face a stable pseudo-random direction so rooftops vary.
  const boardRot = pathRand(building.data.path, 17) * Math.PI * 2;
  const boardWidth = Math.min(1.6, Math.max(1.0, w * 0.72));

  return (
    <group
      ref={group}
      position={[building.x, 0, building.z]}
      onPointerOver={handlers.onPointerOver}
      onPointerMove={handlers.onPointerMove}
      onPointerOut={handlers.onPointerOut}
      onClick={handlers.onClick}
    >
      {tier === "hut" && (
        <>
          {/* neon wireframe house: black faces, glowing outline */}
          {yardMat && (
            <mesh geometry={unitBox} material={yardMat} scale={[w * 1.55, 0.05, d * 1.5]} receiveShadow />
          )}
          {neonPart("walls", [0, 0.04, 0], [w * 0.92, h * 0.5, d * 0.88])}
          {neonPart(
            "roof",
            [0, h * 0.52, 0],
            [w * 1.1, h * 0.5, d * 1.02],
            unitGable,
            unitGableEdges,
          )}
          {neonPart("door", [w * 0.16, 0.04, d * 0.41], [w * 0.17, h * 0.34, 0.07])}
          {neonPart("window-front", [-w * 0.16, h * 0.18, d * 0.41], [w * 0.26, h * 0.18, 0.06])}
          {neonPart("window-side", [w * 0.43, h * 0.18, -d * 0.1], [0.06, h * 0.18, d * 0.3])}
          {neonPart("chimney", [-w * 0.26, h * 0.55, -d * 0.18], [w * 0.11, h * 0.45, w * 0.11])}
          {/* front steps up to the door */}
          {neonPart("step-1", [w * 0.16, 0.04, d * 0.49], [w * 0.2, h * 0.08, 0.1])}
          {neonPart("step-2", [w * 0.16, 0.04, d * 0.56], [w * 0.24, h * 0.04, 0.1])}
        </>
      )}

      {tier === "small" && (
        <>
          {/* low-rise shop: lit windows, warm storefront, neon sign band */}
          <mesh
            geometry={unitBox}
            material={windowMat ?? baseMat}
            scale={[w, h * 0.82, d]}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={unitBox}
            material={warmMat}
            position={[0, 0, d * 0.48]}
            scale={[w * 0.42, h * 0.2, 0.06]}
          />
          <mesh
            geometry={unitBox}
            material={signMat}
            position={[0, h * 0.82, 0]}
            scale={[w * 1.05, h * 0.1, d * 1.05]}
          />
          <mesh
            geometry={unitBox}
            material={trimMat}
            position={[0, h * 0.92, 0]}
            scale={[w * 1.08, h * 0.08, d * 1.08]}
            castShadow
          />
        </>
      )}

      {tier === "mid" && (
        <>
          <mesh
            geometry={unitBox}
            material={windowMat ?? baseMat}
            scale={[w, h * 0.94, d]}
            castShadow
            receiveShadow
          />
          {/* neon parapet band */}
          <mesh
            geometry={unitBox}
            material={signMat}
            position={[0, h * 0.94, 0]}
            scale={[w * 1.05, h * 0.06, d * 1.05]}
          />
          {/* rooftop unit */}
          <mesh
            geometry={unitBox}
            material={trimMat}
            position={[w * 0.15, h, d * -0.12]}
            scale={[w * 0.3, h * 0.07, d * 0.3]}
          />
          {/* rooftop billboard with the file name */}
          {boardMat && (
            <group position={[0, h, 0]} rotation={[0, boardRot, 0]}>
              <mesh
                geometry={unitBox}
                material={darkMat}
                position={[-boardWidth * 0.38, 0, 0]}
                scale={[0.06, 0.34, 0.06]}
              />
              <mesh
                geometry={unitBox}
                material={darkMat}
                position={[boardWidth * 0.38, 0, 0]}
                scale={[0.06, 0.34, 0.06]}
              />
              <mesh
                geometry={unitBox}
                material={boardMat}
                position={[0, 0.3, 0]}
                scale={[boardWidth, boardWidth * 0.36, 0.07]}
              />
            </group>
          )}
        </>
      )}

      {tier === "sky" && (
        <>
          <mesh
            geometry={unitBox}
            material={windowMat ?? baseMat}
            scale={[w, h * 0.68, d]}
            castShadow
            receiveShadow
          />
          {/* upper setback */}
          <mesh
            geometry={unitBox}
            material={windowMat ?? baseMat}
            position={[0, h * 0.68, 0]}
            scale={[w * 0.68, h * 0.28, d * 0.68]}
            castShadow
          />
          <mesh
            geometry={unitBox}
            material={trimMat}
            position={[0, h * 0.96, 0]}
            scale={[w * 0.74, h * 0.04, d * 0.74]}
          />
          <mesh
            geometry={unitAntenna}
            material={trimMat}
            position={[0, h, 0]}
            scale={[w * 0.05, h * 0.16, w * 0.05]}
          />
        </>
      )}
    </group>
  );
}
