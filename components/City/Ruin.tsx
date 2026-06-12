"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import type { PlacedBuilding } from "@/types";
import { useCityStore } from "@/store/cityStore";
import { riseDelay, unitBox, useBuildingInteraction } from "./Building";

// Deterministic pseudo-random in [0,1) from the file path, so rubble
// looks the same on every visit.
function rand(path: string, salt: number): number {
  let h = salt * 2654435761;
  for (let i = 0; i < path.length; i++) h = (h * 31 + path.charCodeAt(i)) | 0;
  return ((h >>> 9) % 1024) / 1024;
}

// Shared yellow/black hazard-stripe texture for the demolition barricades.
let hazardTex: THREE.CanvasTexture | null = null;
function getHazardTexture(): THREE.CanvasTexture {
  if (hazardTex) return hazardTex;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 16;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffd60a";
  ctx.fillRect(0, 0, 128, 16);
  ctx.fillStyle = "#10131d";
  for (let x = -16; x < 128; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 16);
    ctx.lineTo(x + 16, 0);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x + 16, 16);
    ctx.closePath();
    ctx.fill();
  }
  hazardTex = new THREE.CanvasTexture(canvas);
  hazardTex.wrapS = THREE.RepeatWrapping;
  hazardTex.colorSpace = THREE.SRGBColorSpace;
  return hazardTex;
}

interface RuinProps {
  building: PlacedBuilding;
  totalBuildings: number;
  animationKey: number;
}

/**
 * A crumbled building: a low broken base plus a couple of tilted rubble
 * chunks, in a faded version of the file-type color.
 */
export default function Ruin({ building, totalBuildings, animationKey }: RuinProps) {
  const group = useRef<THREE.Group>(null);
  const handlers = useBuildingInteraction(building);

  const contributorFilter = useCityStore((s) => s.contributorFilter);
  const currentTime = useCityStore((s) => s.currentTime);

  const dimmed =
    contributorFilter !== null &&
    !building.data.contributors.includes(contributorFilter);
  const hiddenByTime =
    currentTime !== Infinity &&
    Date.parse(building.data.firstCommitDate) > currentTime;

  const fadedColor = useMemo(() => {
    const c = new THREE.Color(building.color);
    c.lerp(new THREE.Color("#3a3f4d"), 0.65);
    return c;
  }, [building.color]);

  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: fadedColor,
        flatShading: true,
        transparent: true,
        opacity: 0.75,
        roughness: 1,
      }),
    [fadedColor],
  );
  useEffect(() => () => material.dispose(), [material]);

  // Scorched plot under the rubble, darker than the district plate.
  const plotMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#0a0c13",
        transparent: true,
        roughness: 1,
      }),
    [],
  );
  // Pulsing amber construction beacon — the eye-catcher.
  const beaconMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#ffae00",
        emissive: new THREE.Color("#ffae00"),
        emissiveIntensity: 0.4,
        transparent: true,
        roughness: 1,
      }),
    [],
  );
  useEffect(() => {
    const pulse = gsap.to(beaconMat, {
      emissiveIntensity: 3.4,
      duration: 0.7,
      yoyo: true,
      repeat: -1,
      ease: "sine.inOut",
    });
    return () => {
      pulse.kill();
      plotMat.dispose();
      beaconMat.dispose();
    };
  }, [beaconMat, plotMat]);

  // Barricade ring: striped glowing rails on dark posts.
  const railMat = useMemo(() => {
    const tex = getHazardTexture();
    return new THREE.MeshStandardMaterial({
      map: tex,
      emissive: new THREE.Color("#ffd60a"),
      emissiveIntensity: 0.7,
      emissiveMap: tex,
      transparent: true,
      roughness: 0.9,
    });
  }, []);
  const postMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#2a2e3c",
        flatShading: true,
        transparent: true,
        roughness: 1,
      }),
    [],
  );
  useEffect(
    () => () => {
      railMat.dispose();
      postMat.dispose();
    },
    [railMat, postMat],
  );

  const chunks = useMemo(() => {
    const p = building.data.path;
    const baseHeight = Math.min(1.6, building.height * 0.25 + 0.4);
    return [
      // Broken base wall
      {
        pos: [0, 0, 0] as const,
        scale: [building.width, baseHeight, building.depth] as const,
        rot: 0,
      },
      // Jagged standing remnant
      {
        pos: [
          (rand(p, 1) - 0.5) * building.width * 0.4,
          0,
          (rand(p, 2) - 0.5) * building.depth * 0.4,
        ] as const,
        scale: [
          building.width * 0.35,
          baseHeight * (1.6 + rand(p, 3)),
          building.depth * 0.35,
        ] as const,
        rot: rand(p, 4) * 0.5,
      },
      // Fallen rubble chunks
      {
        pos: [
          (rand(p, 5) - 0.5) * building.width * 0.7,
          0,
          (rand(p, 6) - 0.5) * building.depth * 0.7,
        ] as const,
        scale: [building.width * 0.3, 0.25, building.depth * 0.3] as const,
        rot: rand(p, 7) * Math.PI,
      },
      {
        pos: [
          (rand(p, 8) - 0.5) * building.width * 0.8,
          0,
          (rand(p, 9) - 0.5) * building.depth * 0.8,
        ] as const,
        scale: [building.width * 0.22, 0.18, building.depth * 0.22] as const,
        rot: rand(p, 10) * Math.PI,
      },
      {
        pos: [
          (rand(p, 11) - 0.5) * building.width * 0.5,
          0,
          (rand(p, 12) - 0.5) * building.depth * 0.9,
        ] as const,
        scale: [building.width * 0.16, 0.32, building.depth * 0.16] as const,
        rot: rand(p, 13) * Math.PI,
      },
    ];
  }, [building]);

  useEffect(() => {
    const g = group.current;
    if (!g) return;
    g.scale.setScalar(0.001);
    const tween = gsap.to(g.scale, {
      x: 1,
      y: 1,
      z: 1,
      duration: 0.6,
      ease: "power3.out",
      delay: riseDelay(building.riseOrder, totalBuildings),
    });
    return () => {
      tween.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animationKey]);

  useEffect(() => {
    gsap.to(material, {
      opacity: dimmed ? 0.08 : 0.6,
      duration: 0.3,
      overwrite: "auto",
    });
    gsap.to(railMat, { opacity: dimmed ? 0.08 : 1, duration: 0.3, overwrite: "auto" });
    gsap.to(postMat, { opacity: dimmed ? 0.08 : 1, duration: 0.3, overwrite: "auto" });
    gsap.to(plotMat, { opacity: dimmed ? 0.08 : 1, duration: 0.3, overwrite: "auto" });
    gsap.to(beaconMat, { opacity: dimmed ? 0.08 : 1, duration: 0.3, overwrite: "auto" });
  }, [dimmed, material, railMat, postMat, plotMat, beaconMat]);

  // Fully hide (not just fade) so hidden ruins don't catch pointer events.
  useEffect(() => {
    if (group.current) group.current.visible = !hiddenByTime;
  }, [hiddenByTime]);

  return (
    <group
      ref={group}
      position={[building.x, 0, building.z]}
      onPointerOver={handlers.onPointerOver}
      onPointerMove={handlers.onPointerMove}
      onPointerOut={handlers.onPointerOut}
      onClick={handlers.onClick}
    >
      {chunks.map((chunk, i) => (
        <mesh
          key={i}
          geometry={unitBox}
          material={material}
          position={[chunk.pos[0], 0, chunk.pos[2]]}
          scale={[chunk.scale[0], chunk.scale[1], chunk.scale[2]]}
          rotation={[0, chunk.rot, 0]}
        />
      ))}

      {/* demolition site: scorched plot, two-rail hazard fence, sign, beacon */}
      {(() => {
        const hw = building.width / 2 + 0.3;
        const hd = building.depth / 2 + 0.3;
        const railHeights = [0.22, 0.46];
        return (
          <>
            <mesh
              geometry={unitBox}
              material={plotMat}
              position={[0, -0.02, 0]}
              scale={[hw * 2 + 0.2, 0.06, hd * 2 + 0.2]}
              receiveShadow
            />
            {railHeights.map((y) =>
              [hd, -hd].map((z) => (
                <mesh key={`rail-z${z}-${y}`} material={railMat} position={[0, y, z]}>
                  <boxGeometry args={[hw * 2, 0.1, 0.04]} />
                </mesh>
              )),
            )}
            {railHeights.map((y) =>
              [hw, -hw].map((x) => (
                <mesh
                  key={`rail-x${x}-${y}`}
                  material={railMat}
                  position={[x, y, 0]}
                  rotation={[0, Math.PI / 2, 0]}
                >
                  <boxGeometry args={[hd * 2, 0.1, 0.04]} />
                </mesh>
              )),
            )}
            {[
              [hw, hd],
              [hw, -hd],
              [-hw, hd],
              [-hw, -hd],
            ].map(([x, z]) => (
              <mesh
                key={`post-${x}-${z}`}
                geometry={unitBox}
                material={postMat}
                position={[x, 0, z]}
                scale={[0.08, 0.56, 0.08]}
              />
            ))}
            {/* striped warning sign leaning at the front rail */}
            <mesh
              material={railMat}
              position={[0, 0.3, hd + 0.06]}
              rotation={[-0.18, 0, 0]}
            >
              <boxGeometry args={[Math.min(0.9, hw), 0.4, 0.05]} />
            </mesh>
            {/* pulsing amber beacon on the front-right post */}
            <mesh position={[hw, 0.62, hd]}>
              <sphereGeometry args={[0.09, 6, 5]} />
              <primitive object={beaconMat} attach="material" />
            </mesh>
          </>
        );
      })()}
    </group>
  );
}
