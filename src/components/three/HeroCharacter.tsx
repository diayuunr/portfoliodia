"use client";

import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useAnimations, useGLTF } from "@react-three/drei";
import type { Group, Mesh, Object3D } from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { BlobShadow, useInteraction } from "./avatarShared";
import PrimitiveAvatar from "./PrimitiveAvatar";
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
