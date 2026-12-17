"use client";

import { useEffect, useMemo, type Ref } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { CanvasTexture, type Mesh } from "three";

/** Shared by the primitive and .glb avatars: hover/tap to wave, and a soft blob shadow. */

function setCursor(value: "pointer" | "auto") {
  document.body.style.cursor = value;
}

export function useInteraction(wave: () => void) {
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

/** Soft radial shadow under the feet: far cheaper than real-time shadow maps. */
export function BlobShadow({ shadowRef, floorY, radius = 0.75 }: { shadowRef: Ref<Mesh>; floorY: number; radius?: number }) {
  const map = useBlobTexture();
  return (
    <mesh ref={shadowRef} position={[0, floorY + 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <circleGeometry args={[radius, 32]} />
      <meshBasicMaterial map={map} transparent opacity={0.42} depthWrite={false} />
    </mesh>
  );
}
