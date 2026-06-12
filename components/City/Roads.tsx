"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CityLayout } from "@/types";

const ROAD_WIDTH = 1.3;
const DASH_LENGTH = 0.5;
const DASH_SPACING = 1.4;

/**
 * Asphalt strips connecting districts plus dashed center lines.
 * One InstancedMesh for the strips, one for every dash in the city.
 */
interface Patch {
  x: number;
  z: number;
  w: number;
  d: number;
}

const MAX_INTERSECTIONS = 200;
const CROSSWALK_STRIPES = 4;

export default function Roads({ layout }: { layout: CityLayout }) {
  const stripRef = useRef<THREE.InstancedMesh>(null);
  const dashRef = useRef<THREE.InstancedMesh>(null);
  const patchRef = useRef<THREE.InstancedMesh>(null);
  const stripeRef = useRef<THREE.InstancedMesh>(null);

  const { strips, dashes, patches, stripes } = useMemo(() => {
    const strips = layout.roads.map((r) => {
      const length = Math.hypot(r.x2 - r.x1, r.z2 - r.z1);
      const angle = Math.atan2(r.x2 - r.x1, r.z2 - r.z1);
      return {
        cx: (r.x1 + r.x2) / 2,
        cz: (r.z1 + r.z2) / 2,
        length,
        angle,
        width: r.width ?? ROAD_WIDTH,
        x1: r.x1,
        z1: r.z1,
      };
    });
    const dashes: { x: number; z: number; angle: number }[] = [];
    for (const s of strips) {
      const dir = { x: Math.sin(s.angle), z: Math.cos(s.angle) };
      const count = Math.floor(s.length / DASH_SPACING);
      for (let i = 1; i < count; i++) {
        dashes.push({
          x: s.x1 + dir.x * i * DASH_SPACING,
          z: s.z1 + dir.z * i * DASH_SPACING,
          angle: s.angle,
        });
      }
    }

    // Intersections: where a vertical street crosses a horizontal one, lay
    // an asphalt patch (covers the dashes through the junction) and zebra
    // crosswalks on each approach arm.
    const AXIS_EPS = 0.01;
    const verticals = layout.roads.filter((r) => Math.abs(r.x1 - r.x2) < AXIS_EPS);
    const horizontals = layout.roads.filter((r) => Math.abs(r.z1 - r.z2) < AXIS_EPS);
    const patches: Patch[] = [];
    const stripes: Patch[] = [];
    outer: for (const v of verticals) {
      const vx = v.x1;
      const vzLo = Math.min(v.z1, v.z2);
      const vzHi = Math.max(v.z1, v.z2);
      const wv = v.width ?? ROAD_WIDTH;
      for (const h of horizontals) {
        const hz = h.z1;
        const hxLo = Math.min(h.x1, h.x2);
        const hxHi = Math.max(h.x1, h.x2);
        const wh = h.width ?? ROAD_WIDTH;
        if (vx < hxLo - 0.01 || vx > hxHi + 0.01) continue;
        if (hz < vzLo - 0.01 || hz > vzHi + 0.01) continue;
        patches.push({ x: vx, z: hz, w: wv + 0.12, d: wh + 0.12 });
        // crosswalks across the vertical road (north/south arms)
        for (const dir of [1, -1]) {
          const edge = hz + dir * (wh / 2 + 0.22);
          const armReaches = dir === 1 ? vzHi > edge + 0.8 : vzLo < edge - 0.8;
          if (!armReaches) continue;
          for (let s = 0; s < CROSSWALK_STRIPES; s++) {
            stripes.push({ x: vx, z: edge + dir * s * 0.2, w: wv * 0.78, d: 0.1 });
          }
        }
        // crosswalks across the horizontal road (east/west arms)
        for (const dir of [1, -1]) {
          const edge = vx + dir * (wv / 2 + 0.22);
          const armReaches = dir === 1 ? hxHi > edge + 0.8 : hxLo < edge - 0.8;
          if (!armReaches) continue;
          for (let s = 0; s < CROSSWALK_STRIPES; s++) {
            stripes.push({ x: edge + dir * s * 0.2, z: hz, w: 0.1, d: wh * 0.78 });
          }
        }
        if (patches.length >= MAX_INTERSECTIONS) break outer;
      }
    }
    return { strips, dashes, patches, stripes };
  }, [layout]);

  useEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);

    const strip = stripRef.current;
    if (strip) {
      strips.forEach((s, i) => {
        q.setFromAxisAngle(up, s.angle);
        m.compose(
          new THREE.Vector3(s.cx, 0.02, s.cz),
          q,
          new THREE.Vector3(s.width, 0.04, s.length),
        );
        strip.setMatrixAt(i, m);
      });
      strip.instanceMatrix.needsUpdate = true;
    }

    const dash = dashRef.current;
    if (dash) {
      dashes.forEach((s, i) => {
        q.setFromAxisAngle(up, s.angle);
        m.compose(
          new THREE.Vector3(s.x, 0.05, s.z),
          q,
          new THREE.Vector3(0.07, 0.02, DASH_LENGTH),
        );
        dash.setMatrixAt(i, m);
      });
      dash.instanceMatrix.needsUpdate = true;
    }

    // Junction patches sit above the dashes; crosswalk stripes above both.
    const patch = patchRef.current;
    if (patch) {
      patches.forEach((p, i) => {
        m.makeScale(p.w, 0.024, p.d);
        m.setPosition(p.x, 0.05, p.z);
        patch.setMatrixAt(i, m);
      });
      patch.instanceMatrix.needsUpdate = true;
    }
    const stripe = stripeRef.current;
    if (stripe) {
      stripes.forEach((p, i) => {
        m.makeScale(p.w, 0.02, p.d);
        m.setPosition(p.x, 0.058, p.z);
        stripe.setMatrixAt(i, m);
      });
      stripe.instanceMatrix.needsUpdate = true;
    }
  }, [strips, dashes, patches, stripes]);

  if (strips.length === 0) return null;

  return (
    <group>
      <instancedMesh
        ref={stripRef}
        args={[undefined, undefined, strips.length]}
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#272d45" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={dashRef} args={[undefined, undefined, Math.max(1, dashes.length)]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#d8d9a8"
          emissive="#d8d9a8"
          emissiveIntensity={0.25}
          roughness={1}
        />
      </instancedMesh>
      {patches.length > 0 && (
        <instancedMesh ref={patchRef} args={[undefined, undefined, patches.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#272d45" roughness={1} />
        </instancedMesh>
      )}
      {stripes.length > 0 && (
        <instancedMesh ref={stripeRef} args={[undefined, undefined, stripes.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial
            color="#d9dde9"
            emissive="#d9dde9"
            emissiveIntensity={0.3}
            roughness={1}
          />
        </instancedMesh>
      )}
    </group>
  );
}
