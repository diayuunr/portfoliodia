"use client";

/**
 * The only place that imports @react-three/fiber's <Canvas>.
 *
 * Never import this file directly from a page or server component: import
 * `SceneCanvas` from "@/components/three" instead, which loads it through
 * next/dynamic with { ssr: false } so three.js stays out of the server render
 * and out of the initial JS bundle.
 */
import { Suspense, type ReactNode } from "react";
import { Canvas, type CanvasProps } from "@react-three/fiber";
import { AdaptiveDpr, Preload } from "@react-three/drei";

export interface SceneCanvasProps extends Omit<CanvasProps, "children"> {
  children: ReactNode;
  className?: string;
}

export default function SceneCanvas({ children, className, ...canvasProps }: SceneCanvasProps) {
  return (
    <Canvas
      className={className}
      dpr={[1, 1.75]}
      shadows
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ position: [0, 1.5, 6], fov: 45 }}
      {...canvasProps}
    >
      <Suspense fallback={null}>
        {children}
        <Preload all />
      </Suspense>
      <AdaptiveDpr />
    </Canvas>
  );
}
