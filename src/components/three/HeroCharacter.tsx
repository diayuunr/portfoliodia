"use client";

import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useAnimations, useGLTF } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import { CanvasTexture, type Group, type Mesh, type Object3D } from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { useCharacterRig } from "./useCharacterRig";

/* -------------------------------------------------------------------------- */
/*  Public component                                                          */
/* -------------------------------------------------------------------------- */

export interface HeroCharacterProps {
  /** Path to a .glb in /public. Omit to use the built-in primitive avatar. */
  modelUrl?: string;
  reducedMotion?: boolean;
  /** World-space Y of the floor the character stands on. */
  floorY?: number;
}

/**
 * The hero avatar. With `modelUrl` it loads a .glb; while that loads, or if it
 * fails (404, bad file), the primitive avatar is shown, so the hero never breaks.
 */
export default function HeroCharacter({ modelUrl, reducedMotion = false, floorY = -1.1 }: HeroCharacterProps) {
  const fallback = <PrimitiveAvatar reducedMotion={reducedMotion} floorY={floorY} />;
  if (!modelUrl) return fallback;
  return (
    <ModelErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <GltfAvatar url={modelUrl} reducedMotion={reducedMotion} floorY={floorY} />
      </Suspense>
    </ModelErrorBoundary>
  );
}

/* -------------------------------------------------------------------------- */
/*  Shared bits                                                               */
/* -------------------------------------------------------------------------- */

const PALETTE = {
  skin: "#f2c9a5",
  cheek: "#ee8b74",
  hair: "#3a2820",
  eye: "#22191a",
  sweater: "#c4694a",
  collar: "#f3eadb",
  pants: "#4a3f36",
  shoes: "#2b221d",
} as const;

function setCursor(value: "pointer" | "auto") {
  document.body.style.cursor = value;
}

function useInteraction(wave: () => void) {
  useEffect(() => () => setCursor("auto"), []);
  return {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      if (e.pointerType !== "touch") setCursor("pointer");
      wave();
    },
    onPointerOut: () => setCursor("auto"),
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      wave();
    },
  };
}

/** Soft radial blob shadow: far cheaper than real-time shadow maps. */
function useBlobTexture() {
  return useMemo(() => {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, "rgba(20,12,8,1)");
    g.addColorStop(0.55, "rgba(20,12,8,0.45)");
    g.addColorStop(1, "rgba(20,12,8,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return new CanvasTexture(canvas);
  }, []);
}

function BlobShadow({ shadowRef, floorY, radius = 0.75 }: { shadowRef: React.Ref<Mesh>; floorY: number; radius?: number }) {
  const map = useBlobTexture();
  return (
    <mesh ref={shadowRef} position={[0, floorY + 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <circleGeometry args={[radius, 32]} />
      <meshBasicMaterial map={map} transparent opacity={0.42} depthWrite={false} />
    </mesh>
  );
}

/* -------------------------------------------------------------------------- */
/*  Primitive avatar (default)                                                */
/* -------------------------------------------------------------------------- */

const HEAD_R = 0.62;
const ARM_REST = 0.18;

function PrimitiveAvatar({ reducedMotion, floorY }: { reducedMotion: boolean; floorY: number }) {
  const root = useRef<Group>(null);
  const head = useRef<Group>(null);
  const torso = useRef<Group>(null);
  const waveArm = useRef<Group>(null);
  const eyes = useRef<Group>(null);
  const shadow = useRef<Mesh>(null);

  const { wave } = useCharacterRig({ root, head, torso, waveArm, eyes, shadow }, { reducedMotion, armRest: ARM_REST });
  const handlers = useInteraction(wave);

  return (
    <group>
      <BlobShadow shadowRef={shadow} floorY={floorY} />

      <group ref={root} {...handlers}>
        {/* ---------- Legs & shoes ---------- */}
        {[-0.19, 0.19].map((x) => (
          <group key={x} position={[x, -0.7, 0]}>
            <mesh>
              <capsuleGeometry args={[0.135, 0.28, 6, 16]} />
              <meshToonMaterial color={PALETTE.pants} />
            </mesh>
            <mesh position={[0, -0.31, 0.06]} scale={[1, 0.62, 1.35]}>
              <sphereGeometry args={[0.15, 20, 16]} />
              <meshToonMaterial color={PALETTE.shoes} />
            </mesh>
          </group>
        ))}

        {/* ---------- Torso (breathes) ---------- */}
        <group ref={torso} position={[0, 0.1, 0]}>
          <mesh>
            <capsuleGeometry args={[0.43, 0.42, 8, 28]} />
            <meshToonMaterial color={PALETTE.sweater} />
          </mesh>
          {/* Sweater hem stripe */}
          <mesh position={[0, -0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.415, 0.035, 8, 40]} />
            <meshToonMaterial color={PALETTE.collar} />
          </mesh>
          {/* Collar */}
          <mesh position={[0, 0.56, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.24, 0.06, 10, 32]} />
            <meshToonMaterial color={PALETTE.collar} />
          </mesh>
        </group>

        {/* ---------- Arms (pivot at shoulder) ---------- */}
        <group position={[-0.47, 0.42, 0]} rotation={[0, 0, -ARM_REST]}>
          <Arm />
        </group>
        <group ref={waveArm} position={[0.47, 0.42, 0]} rotation={[0, 0, ARM_REST]}>
          <Arm />
        </group>

        {/* ---------- Head (tracks the cursor) ---------- */}
        <group ref={head} position={[0, 1.15, 0]}>
          <mesh>
            <sphereGeometry args={[HEAD_R, 48, 40]} />
            <meshToonMaterial color={PALETTE.skin} />
          </mesh>

          {/* Ears */}
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.6, -0.04, 0]} scale={[0.6, 1, 0.8]}>
              <sphereGeometry args={[0.11, 16, 12]} />
              <meshToonMaterial color={PALETTE.skin} />
            </mesh>
          ))}

          {/* Hair: cap, back volume, side bangs, bun */}
          <mesh rotation={[-0.32, 0, 0]}>
            <sphereGeometry args={[HEAD_R + 0.04, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
            <meshToonMaterial color={PALETTE.hair} />
          </mesh>
          <mesh position={[0, -0.12, -0.14]} scale={[1.04, 1, 0.9]}>
            <sphereGeometry args={[HEAD_R, 40, 32]} />
            <meshToonMaterial color={PALETTE.hair} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.43, 0.22, 0.36]} rotation={[0.3, 0, s * 0.7]} scale={[0.55, 1, 0.5]}>
              <sphereGeometry args={[0.24, 20, 16]} />
              <meshToonMaterial color={PALETTE.hair} />
            </mesh>
          ))}
          <mesh position={[0, 0.66, -0.16]}>
            <sphereGeometry args={[0.22, 28, 20]} />
            <meshToonMaterial color={PALETTE.hair} />
          </mesh>

          {/* Eyes (blink) */}
          <group ref={eyes} position={[0, 0.02, 0]}>
            {[-1, 1].map((s) => (
              <group key={s} position={[s * 0.2, 0, 0.565]}>
                <mesh scale={[1, 1.25, 0.6]}>
                  <sphereGeometry args={[0.072, 20, 16]} />
                  <meshBasicMaterial color={PALETTE.eye} />
                </mesh>
                <mesh position={[0.024, 0.035, 0.04]}>
                  <sphereGeometry args={[0.022, 10, 8]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
              </group>
            ))}
          </group>

          {/* Cheeks */}
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.33, -0.12, 0.505]} rotation={[0, s * 0.55, 0]} scale={[1, 0.6, 0.3]}>
              <sphereGeometry args={[0.085, 16, 12]} />
              <meshBasicMaterial color={PALETTE.cheek} transparent opacity={0.55} depthWrite={false} />
            </mesh>
          ))}

          {/* Smile */}
          <mesh position={[0, -0.13, 0.593]} rotation={[0.15, 0, Math.PI]}>
            <torusGeometry args={[0.075, 0.017, 8, 24, Math.PI]} />
            <meshBasicMaterial color={PALETTE.eye} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function Arm() {
  return (
    <>
      <mesh position={[0, -0.3, 0]}>
        <capsuleGeometry args={[0.115, 0.38, 6, 16]} />
        <meshToonMaterial color={PALETTE.sweater} />
      </mesh>
      <mesh position={[0, -0.6, 0]}>
        <sphereGeometry args={[0.12, 20, 16]} />
        <meshToonMaterial color={PALETTE.skin} />
      </mesh>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  .glb avatar (swap-in)                                                     */
/* -------------------------------------------------------------------------- */

// Common bone names across Mixamo, Ready Player Me, VRoid and Blender rigs.
const HEAD_BONES = ["Head", "head", "mixamorigHead", "mixamorig:Head", "J_Bip_C_Head", "Head_M"];

function findBone(scene: Object3D, names: readonly string[]): Object3D | null {
  for (const n of names) {
    const found = scene.getObjectByName(n);
    if (found) return found;
  }
  return null;
}

/**
 * Expected model: feet at origin, facing +Z, about 3 units tall (rescale below if not).
 * If the file has an animation whose name contains "idle", it is played; the
 * rig's cursor tracking is layered on top by overriding the head bone rotation.
 */
function GltfAvatar({ url, reducedMotion, floorY }: { url: string; reducedMotion: boolean; floorY: number }) {
  const { scene, animations } = useGLTF(url);
  const model = useMemo(() => cloneSkinned(scene), [scene]);

  const root = useRef<Group>(null);
  const shadow = useRef<Mesh>(null);
  // Head bone drives cursor tracking; without one, only the body turns.
  // No wave arm is wired because arm-bone rest axes differ per rig: the rig
  // plays a happy hop instead. Pass `waveArm` once you know your rig's bone.
  const headBone = useMemo(() => findBone(model, HEAD_BONES), [model]);
  const head = useRef<Object3D | null>(headBone);
  head.current = headBone;

  const { actions, names } = useAnimations(animations, root);
  useEffect(() => {
    const idleName = names.find((n) => /idle/i.test(n)) ?? names[0];
    const action = idleName ? actions[idleName] : undefined;
    action?.reset().fadeIn(0.4).play();
    return () => void action?.fadeOut(0.3);
  }, [actions, names]);

  const { wave } = useCharacterRig({ root, head, shadow }, { reducedMotion });
  const handlers = useInteraction(wave);

  return (
    <group>
      <BlobShadow shadowRef={shadow} floorY={floorY} />
      <group ref={root} {...handlers}>
        <primitive object={model} position={[0, floorY, 0]} />
      </group>
    </group>
  );
}

class ModelErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("[HeroCharacter] Avatar model failed to load, using the built-in avatar.", error);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
