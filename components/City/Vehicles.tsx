"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { CityLayout } from "@/types";

const MAX_CARS = 36;
const CAR_COLORS = ["#e8554d", "#f2b134", "#4fc1e9", "#9ad06b", "#d8d8e0", "#b08ae0"];

interface Car {
  x1: number;
  z1: number;
  dx: number;
  dz: number;
  length: number;
  offset: number; // lane offset, signed = direction of travel
  speed: number;
  phase: number;
  color: string;
}

/** Little cars shuttling along the road network. */
export default function Vehicles({ layout }: { layout: CityLayout }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const cars = useMemo<Car[]>(() => {
    const roads = layout.roads.filter(
      (r) => Math.hypot(r.x2 - r.x1, r.z2 - r.z1) > 2,
    );
    if (roads.length === 0) return [];
    const result: Car[] = [];
    for (let i = 0; i < Math.min(MAX_CARS, roads.length * 2); i++) {
      const r = roads[i % roads.length];
      const length = Math.hypot(r.x2 - r.x1, r.z2 - r.z1);
      const forward = i % 2 === 0;
      const lane = (r.width ?? 1.3) * 0.24;
      result.push({
        x1: r.x1,
        z1: r.z1,
        dx: (r.x2 - r.x1) / length,
        dz: (r.z2 - r.z1) / length,
        length,
        offset: forward ? lane : -lane,
        speed: (2.2 + (i % 5) * 0.5) * (forward ? 1 : -1),
        phase: (i * 0.37) % 1,
        color: CAR_COLORS[i % CAR_COLORS.length],
      });
    }
    return result;
  }, [layout]);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh || cars.length === 0) return;
    const t = state.clock.elapsedTime;
    cars.forEach((car, i) => {
      // Loop along the road; direction baked into speed's sign.
      const raw = (car.phase + (t * car.speed) / car.length) % 1;
      const p = raw < 0 ? raw + 1 : raw;
      const x = car.x1 + car.dx * p * car.length - car.dz * car.offset;
      const z = car.z1 + car.dz * p * car.length + car.dx * car.offset;
      dummy.position.set(x, 0.14, z);
      dummy.rotation.set(0, Math.atan2(car.dx, car.dz) + (car.speed < 0 ? Math.PI : 0), 0);
      dummy.scale.set(0.22, 0.16, 0.42);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (cars.length === 0) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, cars.length]}
      onUpdate={(mesh) => {
        cars.forEach((car, i) => {
          mesh.setColorAt(i, new THREE.Color(car.color));
        });
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.6} metalness={0.2} />
    </instancedMesh>
  );
}
