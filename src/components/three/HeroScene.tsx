"use client";

import { useLayoutEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import { MathUtils, type Group, type PerspectiveCamera, type PointLight } from "three";
import HeroCharacter from "./HeroCharacter";

export interface HeroSceneProps {
  modelUrl?: string;
  reducedMotion?: boolean;
  /** "low" trims particles for phones. */
  quality?: "low" | "high";
}

const FLOOR_Y = -1.1;
const LANTERN_LIGHT = "#ffb35c";
const CAMERA_TARGET = [0, 0.42, 0] as const;

/** A small lantern-lit corner of a studio: rug, hanging lantern, potted plant, drifting dust. */
export default function HeroScene({ modelUrl, reducedMotion = false, quality = "high" }: HeroSceneProps) {
  return (
    <>
      <CameraFit />

      {/* Warm, low-contrast lighting with the lantern as the key accent. */}
      <ambientLight intensity={0.55} color="#ffe6cc" />
      <hemisphereLight args={["#ffd7a3", "#3a2a20", 0.55]} />
      <directionalLight position={[-2.5, 3.5, 4]} intensity={1.35} color="#ffd8ad" />
      <directionalLight position={[3, 2, -3]} intensity={0.9} color="#ff9a5c" />

      <Rug />
      <Plant position={[-1.4, FLOOR_Y, -0.5]} />
      <Lantern position={[1.3, 1.75, 0.1]} reducedMotion={reducedMotion} />

      <HeroCharacter modelUrl={modelUrl} reducedMotion={reducedMotion} floorY={FLOOR_Y} />

      {!reducedMotion && (
        <Sparkles
          count={quality === "low" ? 18 : 42}
          scale={[5, 3.2, 2.5]}
          position={[0, 0.6, -0.4]}
          size={2.4}
          speed={0.25}
          opacity={0.7}
          color="#ffd08a"
        />
      )}
    </>
  );
}

/**
 * Frames the scene for any canvas shape: tall and narrow on desktop, squarish on
 * phones. Moves the camera back until the room (halfWidth × halfHeight around
 * the target) fits, looking slightly down so the rug reads as a floor.
 */
function CameraFit({
  target = CAMERA_TARGET,
  halfWidth = 1.95,
  halfHeight = 1.85,
  elevation = 0.13,
}) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const { width, height } = useThree((s) => s.size);

  useLayoutEffect(() => {
    if (!width || !height) return;
    const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(halfHeight / tan, halfWidth / (tan * (width / height)));
    const [x, y, z] = target;
    camera.position.set(x, y + distance * Math.sin(elevation), z + distance * Math.cos(elevation));
    camera.lookAt(x, y, z);
    camera.updateProjectionMatrix();
  }, [camera, width, height, target, halfWidth, halfHeight, elevation]);

  return null;
}

function Rug() {
  return (
    <group position={[0, FLOOR_Y - 0.01, 0]}>
      <mesh>
        <cylinderGeometry args={[1.65, 1.65, 0.024, 64]} />
        <meshStandardMaterial color="#6b4a37" roughness={0.92} metalness={0} />
      </mesh>
      <mesh position={[0, 0.013, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.3, 1.36, 64]} />
        <meshStandardMaterial color="#d9a066" roughness={0.88} metalness={0} />
      </mesh>
    </group>
  );
}

function Plant({ position }: { position: [number, number, number] }) {
  const leaves: Array<{ p: [number, number, number]; r: [number, number, number]; c: string }> = [
    { p: [0, 0.62, 0], r: [0, 0, 0], c: "#6f7a52" },
    { p: [-0.13, 0.52, 0.04], r: [0, 0, 0.6], c: "#8a9670" },
    { p: [0.14, 0.5, -0.02], r: [0, 0, -0.65], c: "#7c8860" },
    { p: [0.02, 0.5, 0.13], r: [0.6, 0, 0], c: "#9aa585" },
  ];
  return (
    <group position={position}>
      <mesh position={[0, 0.17, 0]}>
        <cylinderGeometry args={[0.22, 0.16, 0.34, 24]} />
        <meshToonMaterial color="#a8825f" />
      </mesh>
      {leaves.map((l, i) => (
        <mesh key={i} position={l.p} rotation={l.r} scale={[0.45, 1, 0.2]}>
          <sphereGeometry args={[0.24, 16, 12]} />
          <meshToonMaterial color={l.c} />
        </mesh>
      ))}
    </group>
  );
}

function Lantern({ position, reducedMotion }: { position: [number, number, number]; reducedMotion: boolean }) {
  const swing = useRef<Group>(null);
  const light = useRef<PointLight>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (swing.current && !reducedMotion) swing.current.rotation.z = Math.sin(t * 0.8) * 0.05;
    // Gentle candle flicker from layered sines (deterministic, no per-frame randomness).
    if (light.current) {
      const f = reducedMotion ? 0 : Math.sin(t * 7.3) * 0.5 + Math.sin(t * 13.1) * 0.3 + Math.sin(t * 2.1) * 0.6;
      light.current.intensity = 9 + f * 0.9;
    }
  });

  // Pivot sits at the ceiling so the lantern swings from its cord.
  return (
    <group position={[position[0], position[1] + 1.2, position[2]]}>
      <group ref={swing}>
        <mesh position={[0, -0.55, 0]}>
          <cylinderGeometry args={[0.008, 0.008, 1.1, 6]} />
          <meshBasicMaterial color="#2b221d" />
        </mesh>
        <group position={[0, -1.2, 0]}>
          <mesh position={[0, 0.12, 0]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.07, 0.012, 8, 20, Math.PI]} />
            <meshToonMaterial color="#2b221d" />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <cylinderGeometry args={[0.13, 0.2, 0.07, 6]} />
            <meshToonMaterial color="#2b221d" />
          </mesh>
          <mesh>
            <cylinderGeometry args={[0.16, 0.16, 0.32, 6]} />
            <meshStandardMaterial color="#ffb45e" emissive="#ff8a2b" emissiveIntensity={1.6} toneMapped={false} />
          </mesh>
          <mesh position={[0, -0.19, 0]}>
            <cylinderGeometry args={[0.2, 0.17, 0.06, 6]} />
            <meshToonMaterial color="#2b221d" />
          </mesh>
          <pointLight ref={light} color={LANTERN_LIGHT} intensity={9} distance={9} decay={2} />
        </group>
      </group>
    </group>
  );
}
