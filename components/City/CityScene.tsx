"use client";

import { useEffect, useRef } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { MapControls, Stars } from "@react-three/drei";
import { gsap } from "gsap";
import type { MapControls as MapControlsImpl } from "three-stdlib";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import type { CityLayout } from "@/types";
import { useCityStore } from "@/store/cityStore";
import Building from "./Building";
import Ruin from "./Ruin";
import Roads from "./Roads";
import StreetLights from "./StreetLights";
import RoadLamps from "./RoadLamps";
import Vehicles from "./Vehicles";
import Trees from "./Trees";
import { Airplanes, Moon } from "./Sky";
import TimesSquare from "./TimesSquare";

/**
 * Google-Maps-style navigation: left-drag pans, wheel zooms toward the
 * cursor, right-drag rotates. MapControls natively turns a shift/cmd
 * +left-drag into a rotate (trackpads have no right-drag), so no custom
 * key handling — a manual remap would fight the built-in modifier logic.
 *
 * On each city load the camera flies in: it starts high overhead on the
 * far side and swoops down to the default framing while the buildings
 * rise. Any pointer/wheel input cancels the intro and hands over control.
 */
function CityControls({
  maxDistance,
  radius,
  animationKey,
}: {
  maxDistance: number;
  radius: number;
  animationKey: number;
}) {
  const controls = useRef<MapControlsImpl>(null);
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const r = radius;
    camera.position.set(-r * 2.3, r * 2.7, r * 0.25);
    c.target.set(0, 0, 0);
    c.enabled = false;
    const finish = () => {
      c.enabled = true;
    };
    const tween = gsap.to(camera.position, {
      x: r * 1.1,
      y: r * 0.85,
      z: r * 1.1,
      duration: 4.2,
      ease: "power3.inOut",
      onUpdate: () => c.update(),
      onComplete: finish,
    });
    const cancel = () => {
      tween.kill();
      finish();
    };
    const dom = gl.domElement;
    dom.addEventListener("pointerdown", cancel, { once: true });
    dom.addEventListener("wheel", cancel, { once: true });
    return () => {
      tween.kill();
      finish();
      dom.removeEventListener("pointerdown", cancel);
      dom.removeEventListener("wheel", cancel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animationKey, radius]);

  return (
    <MapControls
      ref={controls}
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2.05}
      minDistance={4}
      maxDistance={maxDistance}
      zoomToCursor
      target={[0, 0, 0]}
    />
  );
}

function Districts({ layout }: { layout: CityLayout }) {
  return (
    <group>
      {layout.districts.map((d, i) => (
        <group key={d.path || "(root)"} position={[d.x, 0, d.z]}>
          {/* sidewalk rim */}
          <mesh position={[0, -0.04, 0]} receiveShadow>
            <boxGeometry args={[d.width + 0.7, 0.12, d.depth + 0.7]} />
            <meshStandardMaterial color="#343a4e" flatShading roughness={1} />
          </mesh>
          {/* district lot */}
          <mesh position={[0, 0.02, 0]} receiveShadow>
            <boxGeometry args={[d.width, 0.12, d.depth]} />
            <meshStandardMaterial
              color={i % 2 === 0 ? "#1b2030" : "#181d2b"}
              flatShading
              roughness={1}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Ground({ radius }: { radius: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.18, 0]} receiveShadow>
      <circleGeometry args={[radius * 1.6, 48]} />
      <meshStandardMaterial color="#11141f" roughness={1} />
    </mesh>
  );
}

export default function CityScene({ layout }: { layout: CityLayout }) {
  const animationKey = useCityStore((s) => s.animationKey);
  const setSelected = useCityStore((s) => s.setSelected);
  const total = layout.buildings.length;

  // Frame the camera around both the city's spread and its tallest tower.
  const maxHeight = layout.buildings.reduce((m, b) => Math.max(m, b.height), 0);
  const r = Math.max(20, layout.radius, maxHeight * 1.7);

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [r * 1.1, r * 0.85, r * 1.1], fov: 45, near: 0.5, far: r * 12 }}
      onPointerMissed={() => setSelected(null)}
      className="!fixed inset-0"
    >
      <color attach="background" args={["#080c1e"]} />
      <fog attach="fog" args={["#080c1e", r * 1.5, r * 5]} />

      <hemisphereLight args={["#7f9bff", "#160f2e", 0.35]} />
      <directionalLight
        position={[r, r * 1.2, r * 0.5]}
        intensity={0.7}
        color="#cdd6ff"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-r * 1.5}
        shadow-camera-right={r * 1.5}
        shadow-camera-top={r * 1.5}
        shadow-camera-bottom={-r * 1.5}
        shadow-camera-far={r * 6}
      />

      <Stars radius={r * 6} depth={60} count={5000} factor={5} fade speed={0.5} />
      <Moon cityRadius={r} />
      <Airplanes cityRadius={r} />

      <Ground radius={r} />
      <TimesSquare plazaSize={layout.plazaSize} />
      <Roads layout={layout} />
      <Districts layout={layout} />
      <StreetLights layout={layout} />
      <RoadLamps layout={layout} />
      <Trees layout={layout} />
      <Vehicles layout={layout} />

      {layout.buildings.map((b) =>
        b.data.deleted ? (
          <Ruin
            key={b.data.path}
            building={b}
            totalBuildings={total}
            animationKey={animationKey}
          />
        ) : (
          <Building
            key={b.data.path}
            building={b}
            totalBuildings={total}
            animationKey={animationKey}
          />
        ),
      )}

      <CityControls maxDistance={r * 4} radius={r} animationKey={animationKey} />

      <EffectComposer>
        <Bloom
          mipmapBlur
          luminanceThreshold={0.45}
          luminanceSmoothing={0.3}
          intensity={0.9}
        />
      </EffectComposer>
    </Canvas>
  );
}
