"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CityLayout } from "@/types";

const MAX_LAMPS = 240;
const SPACING = 5;
const POLE_HEIGHT = 1.85;
const ARM_LENGTH = 0.55;

// Light cone with its apex at the origin, opening downward to the ground.
const coneGeo = new THREE.ConeGeometry(0.62, POLE_HEIGHT - 0.15, 12, 1, true).translate(
  0,
  -(POLE_HEIGHT - 0.15) / 2,
  0,
);
// Warm pool of light on the asphalt under each lamp head.
const poolGeo = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2);

interface Lamp {
  x: number;
  z: number;
  angle: number; // arm points toward the road center
}

/**
 * Overhanging street lamps along the roads — curved-arm poles on the
 * sidewalk side, heads reaching over the asphalt, with soft visible
 * light cones (additive, no real point lights).
 */
export default function RoadLamps({ layout }: { layout: CityLayout }) {
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const armRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const coneRef = useRef<THREE.InstancedMesh>(null);
  const poolRef = useRef<THREE.InstancedMesh>(null);

  const lamps = useMemo<Lamp[]>(() => {
    const all: Lamp[] = [];
    for (const road of layout.roads) {
      const length = Math.hypot(road.x2 - road.x1, road.z2 - road.z1);
      const count = Math.floor(length / SPACING);
      if (count === 0) continue;
      const dx = (road.x2 - road.x1) / length;
      const dz = (road.z2 - road.z1) / length;
      // perpendicular (left of travel direction)
      const px = -dz;
      const pz = dx;
      const edge = (road.width ?? 1.3) / 2 + 0.3; // pole stands on the kerb
      for (let k = 1; k <= count; k++) {
        const t = k / (count + 1);
        const side = k % 2 === 0 ? 1 : -1; // alternate sides of the road
        const offset = edge * side;
        const x = road.x1 + dx * t * length + px * offset;
        const z = road.z1 + dz * t * length + pz * offset;
        // arm must point back toward the road's center line
        all.push({ x, z, angle: Math.atan2(-px * side, -pz * side) });
      }
    }
    if (all.length <= MAX_LAMPS) return all;
    const step = all.length / MAX_LAMPS;
    return Array.from({ length: MAX_LAMPS }, (_, i) => all[Math.floor(i * step)]);
  }, [layout]);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const local = new THREE.Matrix4();
    const out = new THREE.Matrix4();
    const place = (
      mesh: THREE.InstancedMesh | null,
      i: number,
      base: THREE.Matrix4,
      pos: [number, number, number],
      scale: [number, number, number],
    ) => {
      if (!mesh) return;
      local.compose(
        new THREE.Vector3(...pos),
        new THREE.Quaternion(),
        new THREE.Vector3(...scale),
      );
      out.multiplyMatrices(base, local);
      mesh.setMatrixAt(i, out);
    };

    lamps.forEach((lamp, i) => {
      dummy.position.set(lamp.x, 0, lamp.z);
      dummy.rotation.set(0, lamp.angle, 0);
      dummy.updateMatrix();
      // local +z points toward the road after the yaw rotation
      place(poleRef.current, i, dummy.matrix, [0, POLE_HEIGHT / 2, 0], [0.045, POLE_HEIGHT, 0.045]);
      place(armRef.current, i, dummy.matrix, [0, POLE_HEIGHT - 0.03, ARM_LENGTH / 2], [0.05, 0.05, ARM_LENGTH]);
      place(headRef.current, i, dummy.matrix, [0, POLE_HEIGHT - 0.06, ARM_LENGTH], [0.16, 0.07, 0.22]);
      place(coneRef.current, i, dummy.matrix, [0, POLE_HEIGHT - 0.1, ARM_LENGTH], [1, 1, 1]);
      // ground pool sits under the head, flat on the asphalt
      const pool = poolRef.current;
      if (pool) {
        local.makeScale(1.05, 1, 1.05);
        local.setPosition(
          lamp.x + Math.sin(lamp.angle) * ARM_LENGTH,
          0.065,
          lamp.z + Math.cos(lamp.angle) * ARM_LENGTH,
        );
        pool.setMatrixAt(i, local);
      }
    });
    for (const mesh of [
      poleRef.current,
      armRef.current,
      headRef.current,
      coneRef.current,
      poolRef.current,
    ]) {
      if (mesh) mesh.instanceMatrix.needsUpdate = true;
    }
  }, [lamps]);

  if (lamps.length === 0) return null;

  return (
    <group>
      <instancedMesh ref={poleRef} args={[undefined, undefined, lamps.length]}>
        <cylinderGeometry args={[1, 1.4, 1, 6]} />
        <meshStandardMaterial color="#39405a" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={armRef} args={[undefined, undefined, lamps.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#39405a" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[undefined, undefined, lamps.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#ffeccb"
          emissive="#ffd27a"
          emissiveIntensity={2.6}
          roughness={1}
        />
      </instancedMesh>
      <instancedMesh ref={coneRef} args={[undefined, undefined, lamps.length]} geometry={coneGeo}>
        <meshBasicMaterial
          color="#ffd9a0"
          transparent
          opacity={0.06}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </instancedMesh>
      <instancedMesh ref={poolRef} args={[undefined, undefined, lamps.length]} geometry={poolGeo}>
        <meshBasicMaterial
          color="#ffc97e"
          transparent
          opacity={0.13}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}
