"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useCityStore } from "@/store/cityStore";
import {
  createScreenTexture,
  createTickerTexture,
  formatCount,
} from "@/lib/plazaTexture";

const PYLON_HEIGHT = 10.5;

function screenMaterial(texture: THREE.CanvasTexture): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: "#05070f",
    emissive: new THREE.Color("#ffffff"),
    emissiveIntensity: 1.1,
    emissiveMap: texture,
    map: texture,
  });
}

/**
 * The Times Square of the repo: a glowing pylon at the city center with the
 * repo name in lights, live stats screens, and a scrolling ticker band.
 */
export default function TimesSquare({ plazaSize }: { plazaSize: number }) {
  const city = useCityStore((s) => s.city);
  const tickerOffset = useRef(0);

  const assets = useMemo(() => {
    if (!city) return null;
    const accent = "#00d4ff";
    const pink = "#ff2ec4";
    const green = "#39ff8e";

    const nameTex = createScreenTexture(
      [
        { text: city.owner, size: 54, color: "#dfe9ff" },
        { text: city.repo, size: 78 },
      ],
      accent,
      512,
      224,
    );
    const starsTex = createScreenTexture(
      [
        { text: `★ ${formatCount(city.stars)}`, size: 78 },
        { text: `⑂ ${formatCount(city.forks)}`, size: 60, color: "#dfe9ff" },
      ],
      "#ffd60a",
      384,
      256,
    );
    const statsTex = createScreenTexture(
      [
        { text: `${formatCount(city.totalFiles)} FILES`, size: 52 },
        {
          text: `${formatCount(city.totalCommitsAnalyzed)}${city.truncatedHistory ? "+" : ""} COMMITS`,
          size: 52,
          color: pink,
        },
        { text: `${formatCount(city.contributors.length)} BUILDERS`, size: 52, color: green },
      ],
      green,
      384,
      256,
    );
    const founded = new Date(city.minDate).getFullYear();
    const tickerTex = createTickerTexture(
      city.description
        ? `${city.description}  —  est. ${founded}`
        : `${city.owner}/${city.repo}  —  est. ${founded}`,
      "#9fd8ff",
    );
    tickerTex.repeat.set(0.25, 1);

    return {
      mats: {
        name: screenMaterial(nameTex),
        stars: screenMaterial(starsTex),
        stats: screenMaterial(statsTex),
        ticker: screenMaterial(tickerTex),
      },
      textures: [nameTex, starsTex, statsTex, tickerTex],
      tickerTex,
    };
  }, [city]);

  useEffect(
    () => () => {
      if (!assets) return;
      Object.values(assets.mats).forEach((m) => m.dispose());
      assets.textures.forEach((t) => t.dispose());
    },
    [assets],
  );

  // Scroll the marquee.
  useFrame((_, dt) => {
    if (!assets) return;
    tickerOffset.current = (tickerOffset.current + dt * 0.045) % 1;
    assets.tickerTex.offset.x = tickerOffset.current;
  });

  if (!city || !assets) return null;
  const { mats } = assets;
  const half = plazaSize / 2;

  return (
    <group>
      {/* plaza floor + neon trim */}
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <boxGeometry args={[plazaSize, 0.12, plazaSize]} />
        <meshStandardMaterial color="#1c2136" flatShading roughness={1} />
      </mesh>
      {[
        [0, half - 0.12, plazaSize, 0.08],
        [0, -(half - 0.12), plazaSize, 0.08],
        [half - 0.12, 0, 0.08, plazaSize - 0.4],
        [-(half - 0.12), 0, 0.08, plazaSize - 0.4],
      ].map(([x, z, w, d], i) => (
        <mesh key={i} position={[x as number, 0.1, z as number]}>
          <boxGeometry args={[w as number, 0.04, d as number]} />
          <meshStandardMaterial
            color="#00d4ff"
            emissive="#00d4ff"
            emissiveIntensity={1.4}
            roughness={1}
          />
        </mesh>
      ))}

      {/* central pylon */}
      <mesh position={[0, PYLON_HEIGHT / 2, 0]} castShadow>
        <boxGeometry args={[1.7, PYLON_HEIGHT, 1.7]} />
        <meshStandardMaterial color="#10141f" flatShading roughness={0.9} />
      </mesh>

      {/* repo name screens, north + south */}
      {[1, -1].map((s) => (
        <mesh key={`name${s}`} position={[0, 8.4, s * 0.92]} rotation={[0, s === 1 ? 0 : Math.PI, 0]}>
          <planeGeometry args={[5.6, 2.45]} />
          <primitive object={mats.name} attach="material" />
        </mesh>
      ))}
      {/* stars/forks east, files/commits/builders west */}
      <mesh position={[0.92, 5.6, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[3.4, 2.3]} />
        <primitive object={mats.stars} attach="material" />
      </mesh>
      <mesh position={[-0.92, 5.6, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[3.4, 2.3]} />
        <primitive object={mats.stats} attach="material" />
      </mesh>

      {/* scrolling ticker band around a wider base section */}
      <mesh position={[0, 2.1, 0]}>
        <boxGeometry args={[2.5, 1.1, 2.5]} />
        <meshStandardMaterial color="#0c0f1a" flatShading roughness={1} />
      </mesh>
      {[
        { pos: [0, 2.1, 1.26] as const, rot: 0 },
        { pos: [1.26, 2.1, 0] as const, rot: Math.PI / 2 },
        { pos: [0, 2.1, -1.26] as const, rot: Math.PI },
        { pos: [-1.26, 2.1, 0] as const, rot: -Math.PI / 2 },
      ].map((side, i) => (
        <mesh key={`ticker${i}`} position={[side.pos[0], side.pos[1], side.pos[2]]} rotation={[0, side.rot, 0]}>
          <planeGeometry args={[2.45, 0.8]} />
          <primitive object={mats.ticker} attach="material" />
        </mesh>
      ))}

      {/* corner searchlight beams */}
      {[
        [half - 0.7, half - 0.7],
        [half - 0.7, -(half - 0.7)],
        [-(half - 0.7), half - 0.7],
        [-(half - 0.7), -(half - 0.7)],
      ].map(([x, z], i) => (
        <group key={`beam${i}`} position={[x as number, 0, z as number]}>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.14, 0.2, 0.6, 6]} />
            <meshStandardMaterial color="#2a3046" roughness={1} />
          </mesh>
          <mesh position={[0, 3.6, 0]}>
            <coneGeometry args={[0.55, 6.4, 10, 1, true]} />
            <meshBasicMaterial
              color="#7fd4ff"
              transparent
              opacity={0.05}
              blending={THREE.AdditiveBlending}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
