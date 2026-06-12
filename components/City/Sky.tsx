"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

/**
 * A full moon hanging just above the skyline. It counter-scales with the
 * camera's distance so zooming out never shrinks it into a dot — it stays
 * the same apparent size, anchored near the city. Bloom gives it a halo.
 */
export function Moon({ cityRadius }: { cityRadius: number }) {
  const mesh = useRef<THREE.Mesh>(null);
  const position = useMemo(
    () =>
      new THREE.Vector3(
        -cityRadius * 0.75,
        cityRadius * 0.8,
        -cityRadius * 0.95,
      ),
    [cityRadius],
  );
  // Camera distance to the moon at the initial framing; scale 1 there.
  const referenceDistance = cityRadius * 2.6;

  useFrame(({ camera }) => {
    const m = mesh.current;
    if (!m) return;
    const scale = camera.position.distanceTo(position) / referenceDistance;
    m.scale.setScalar(Math.max(0.7, scale));
  });

  return (
    <mesh ref={mesh} position={position}>
      <sphereGeometry args={[cityRadius * 0.15, 24, 18]} />
      <meshStandardMaterial
        color="#e9edff"
        emissive="#dfe6ff"
        emissiveIntensity={1.05}
        roughness={1}
        fog={false}
      />
    </mesh>
  );
}

interface PlaneState {
  active: boolean;
  nextAt: number;
  dir: THREE.Vector3;
  speed: number;
}

/** A low-poly aeroplane that periodically crosses the sky, lights blinking. */
function Airplane({ cityRadius, seed }: { cityRadius: number; seed: number }) {
  const group = useRef<THREE.Group>(null);
  const blinkMat = useRef<THREE.MeshStandardMaterial>(null);
  const state = useRef<PlaneState>({
    active: false,
    nextAt: 1 + seed * 5,
    dir: new THREE.Vector3(1, 0, 0),
    speed: 10,
  });
  const scale = Math.max(1.5, cityRadius * 0.045);

  useFrame(({ clock }, dt) => {
    const g = group.current;
    if (!g) return;
    const s = state.current;
    const t = clock.elapsedTime;

    if (!s.active) {
      g.visible = false;
      if (t < s.nextAt) return;
      // Spawn on a random bearing outside the city, headed across it.
      // Altitude stays just above the tallest tower (~0.59 * cityRadius).
      const angle = Math.random() * Math.PI * 2;
      const R = cityRadius * 1.9;
      g.position.set(
        Math.cos(angle) * R,
        cityRadius * (0.62 + Math.random() * 0.22),
        Math.sin(angle) * R,
      );
      const heading = angle + Math.PI + (Math.random() - 0.5) * 0.7;
      s.dir.set(Math.cos(heading), 0, Math.sin(heading)).normalize();
      s.speed = cityRadius * 0.09 + 4;
      s.active = true;
      g.lookAt(g.position.clone().add(s.dir));
      return;
    }

    g.visible = true;
    g.position.addScaledVector(s.dir, s.speed * dt);
    if (Math.hypot(g.position.x, g.position.z) > cityRadius * 2.1) {
      s.active = false;
      s.nextAt = t + 4 + Math.random() * 8; // short quiet gap between flights
    }
    if (blinkMat.current) {
      blinkMat.current.emissiveIntensity = (t * 2.5) % 1 < 0.18 ? 6 : 0.2;
    }
  });

  return (
    <group ref={group} visible={false} scale={scale}>
      {/* fuselage */}
      <mesh>
        <boxGeometry args={[0.22, 0.2, 1.5]} />
        <meshStandardMaterial color="#dfe6f5" emissive="#bcc8e8" emissiveIntensity={0.6} flatShading fog={false} />
      </mesh>
      {/* lit cabin windows along both sides */}
      <mesh>
        <boxGeometry args={[0.24, 0.06, 1.1]} />
        <meshStandardMaterial color="#3a3320" emissive="#ffd9a0" emissiveIntensity={1.6} fog={false} />
      </mesh>
      {/* wings */}
      <mesh position={[0, 0, 0.1]}>
        <boxGeometry args={[1.9, 0.05, 0.38]} />
        <meshStandardMaterial color="#aeb9d6" flatShading fog={false} />
      </mesh>
      {/* tail fin + tailplane */}
      <mesh position={[0, 0.18, -0.62]}>
        <boxGeometry args={[0.05, 0.32, 0.3]} />
        <meshStandardMaterial color="#aeb9d6" flatShading fog={false} />
      </mesh>
      <mesh position={[0, 0.06, -0.64]}>
        <boxGeometry args={[0.7, 0.04, 0.24]} />
        <meshStandardMaterial color="#aeb9d6" flatShading fog={false} />
      </mesh>
      {/* blinking anti-collision light */}
      <mesh position={[0, 0.36, -0.62]}>
        <sphereGeometry args={[0.07, 6, 5]} />
        <meshStandardMaterial
          ref={blinkMat}
          color="#ff4d4d"
          emissive="#ff3b3b"
          emissiveIntensity={0.15}
          fog={false}
        />
      </mesh>
    </group>
  );
}

export function Airplanes({ cityRadius }: { cityRadius: number }) {
  const seeds = useMemo(() => [0.05, 0.45, 0.85], []);
  return (
    <>
      {seeds.map((seed) => (
        <Airplane key={seed} cityRadius={cityRadius} seed={seed} />
      ))}
    </>
  );
}
