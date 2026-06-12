"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CityLayout } from "@/types";

const MAX_TREES = 380;
const SPACING = 3.4;
const FOLIAGE_COLORS = ["#1fd978", "#16b56a", "#2effa6", "#0f9e5c"];

// Deterministic per-position jitter so the forest doesn't reshuffle on rerender.
function jitter(i: number, salt: number): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x); // 0..1
}

/**
 * Low-poly street trees: instanced trunks + icosahedron canopies planted
 * along district sidewalks (corners are left to the lamp posts).
 */
export default function Trees({ layout }: { layout: CityLayout }) {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const leafRef = useRef<THREE.InstancedMesh>(null);

  const spots = useMemo(() => {
    const all: { x: number; z: number; scale: number; colorIdx: number }[] = [];
    let n = 0;
    for (const d of layout.districts) {
      const hw = d.width / 2 + 0.45;
      const hd = d.depth / 2 + 0.45;
      // walk each edge, skipping the corner spots used by street lights
      const edges: Array<[number, number, number, number]> = [
        [d.x - hw + 1.2, d.z - hd, d.x + hw - 1.2, d.z - hd],
        [d.x - hw + 1.2, d.z + hd, d.x + hw - 1.2, d.z + hd],
        [d.x - hw, d.z - hd + 1.2, d.x - hw, d.z + hd - 1.2],
        [d.x + hw, d.z - hd + 1.2, d.x + hw, d.z + hd - 1.2],
      ];
      for (const [x1, z1, x2, z2] of edges) {
        const len = Math.hypot(x2 - x1, z2 - z1);
        const count = Math.floor(len / SPACING);
        for (let i = 0; i <= count; i++) {
          n++;
          if (jitter(n, 3) < 0.35) continue; // gaps keep it organic
          const t = count === 0 ? 0.5 : i / count;
          all.push({
            x: x1 + (x2 - x1) * t + (jitter(n, 5) - 0.5) * 0.3,
            z: z1 + (z2 - z1) * t + (jitter(n, 7) - 0.5) * 0.3,
            scale: 0.75 + jitter(n, 11) * 0.6,
            colorIdx: Math.floor(jitter(n, 13) * FOLIAGE_COLORS.length),
          });
        }
      }
    }
    if (all.length <= MAX_TREES) return all;
    const step = all.length / MAX_TREES;
    return Array.from({ length: MAX_TREES }, (_, i) => all[Math.floor(i * step)]);
  }, [layout]);

  useEffect(() => {
    const m = new THREE.Matrix4();
    const color = new THREE.Color();
    const trunk = trunkRef.current;
    const leaf = leafRef.current;
    spots.forEach((s, i) => {
      const h = 0.5 * s.scale;
      m.makeScale(0.06, h, 0.06);
      m.setPosition(s.x, h / 2, s.z);
      trunk?.setMatrixAt(i, m);
      m.makeScale(0.42 * s.scale, 0.55 * s.scale, 0.42 * s.scale);
      m.setPosition(s.x, h + 0.3 * s.scale, s.z);
      leaf?.setMatrixAt(i, m);
      leaf?.setColorAt(i, color.set(FOLIAGE_COLORS[s.colorIdx]));
    });
    if (trunk) trunk.instanceMatrix.needsUpdate = true;
    if (leaf) {
      leaf.instanceMatrix.needsUpdate = true;
      if (leaf.instanceColor) leaf.instanceColor.needsUpdate = true;
    }
  }, [spots]);

  if (spots.length === 0) return null;

  return (
    <group>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, spots.length]}>
        <cylinderGeometry args={[1, 1, 1, 5]} />
        <meshStandardMaterial color="#4a3a2e" flatShading roughness={1} />
      </instancedMesh>
      <instancedMesh ref={leafRef} args={[undefined, undefined, spots.length]} castShadow>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial flatShading roughness={0.9} />
      </instancedMesh>
    </group>
  );
}
