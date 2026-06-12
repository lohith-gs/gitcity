"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CityLayout } from "@/types";

const MAX_LIGHTS = 240;
const POLE_HEIGHT = 1.1;

/**
 * Lamp posts at district corners: instanced poles + glowing bulbs.
 * No real point lights — emissive spheres keep it cheap.
 */
export default function StreetLights({ layout }: { layout: CityLayout }) {
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const bulbRef = useRef<THREE.InstancedMesh>(null);

  const spots = useMemo(() => {
    const all: { x: number; z: number }[] = [];
    for (const d of layout.districts) {
      const hw = d.width / 2 + 0.45;
      const hd = d.depth / 2 + 0.45;
      all.push(
        { x: d.x - hw, z: d.z - hd },
        { x: d.x + hw, z: d.z - hd },
        { x: d.x - hw, z: d.z + hd },
        { x: d.x + hw, z: d.z + hd },
      );
    }
    if (all.length <= MAX_LIGHTS) return all;
    // Thin out evenly for huge cities.
    const step = all.length / MAX_LIGHTS;
    return Array.from({ length: MAX_LIGHTS }, (_, i) => all[Math.floor(i * step)]);
  }, [layout]);

  useEffect(() => {
    const m = new THREE.Matrix4();
    const pole = poleRef.current;
    const bulb = bulbRef.current;
    spots.forEach((s, i) => {
      m.makeScale(0.05, POLE_HEIGHT, 0.05);
      m.setPosition(s.x, POLE_HEIGHT / 2, s.z);
      pole?.setMatrixAt(i, m);
      m.makeScale(0.12, 0.12, 0.12);
      m.setPosition(s.x, POLE_HEIGHT + 0.05, s.z);
      bulb?.setMatrixAt(i, m);
    });
    if (pole) pole.instanceMatrix.needsUpdate = true;
    if (bulb) bulb.instanceMatrix.needsUpdate = true;
  }, [spots]);

  if (spots.length === 0) return null;

  return (
    <group>
      <instancedMesh ref={poleRef} args={[undefined, undefined, spots.length]}>
        <cylinderGeometry args={[1, 1, 1, 5]} />
        <meshStandardMaterial color="#3d4254" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={bulbRef} args={[undefined, undefined, spots.length]}>
        <sphereGeometry args={[1, 6, 5]} />
        <meshStandardMaterial
          color="#ffe6b0"
          emissive="#ffd27a"
          emissiveIntensity={2.2}
          roughness={1}
        />
      </instancedMesh>
    </group>
  );
}
