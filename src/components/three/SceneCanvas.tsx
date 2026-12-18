"use client";

/**
 * The only place that imports @react-three/fiber's <Canvas>.
 *
 * Never import this file directly from a page or server component: import
 * `SceneCanvas` from "@/components/three" instead, which loads it through
 * next/dynamic with { ssr: false } so three.js stays out of the server render
 * and out of the initial JS bundle.
 *
 * Resilience, shared by every scene:
 * - No WebGL at all → a calm static notice (and `onUnavailable` for pages with a 2D fallback).
 * - WebGL context lost (GPU reset, mobile memory pressure) → a "paused" notice; the scene
 *   remounts automatically when the browser restores the context, or on "Reload".
 */
import { Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import { Canvas, type CanvasProps } from "@react-three/fiber";
import { AdaptiveDpr, Preload } from "@react-three/drei";
import type { WebGLRenderer } from "three";

export interface SceneCanvasProps extends Omit<CanvasProps, "children"> {
  children: ReactNode;
  className?: string;
  /** Called once if this browser cannot create a WebGL context. */
  onUnavailable?: () => void;
}

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

function Notice({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="absolute inset-0 grid place-items-center p-6" role="status" aria-live="polite">
      <div className="max-w-xs text-center">
        <div aria-hidden className="mx-auto mb-4 size-10 rounded-full bg-lantern/60 shadow-lantern" />
        <p className="font-display text-xl text-foreground">{title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{body}</p>
        {action}
      </div>
    </div>
  );
}

export default function SceneCanvas({ children, className, onUnavailable, onCreated, ...canvasProps }: SceneCanvasProps) {
  const [supported] = useState(hasWebGL);
  const [lost, setLost] = useState(false);
  const [generation, setGeneration] = useState(0);

  useEffect(() => {
    if (!supported) onUnavailable?.();
  }, [supported, onUnavailable]);

  const reload = useCallback(() => {
    setLost(false);
    setGeneration((g) => g + 1);
  }, []);

  const handleCreated: CanvasProps["onCreated"] = (state) => {
    const el = (state.gl as WebGLRenderer).domElement;
    el.addEventListener("webglcontextlost", (e) => {
      e.preventDefault(); // lets the browser restore the context later
      setLost(true);
    });
    el.addEventListener("webglcontextrestored", reload);
    onCreated?.(state);
  };

  if (!supported) {
    return (
      <div className={`relative h-full w-full ${className ?? ""}`}>
        <Notice title="3D isn't available here" body="Your browser or device has WebGL turned off, so this scene is resting." />
      </div>
    );
  }

  return (
    <div className={`relative h-full w-full ${className ?? ""}`}>
      <Canvas
        key={generation}
        dpr={[1, 1.75]}
        shadows="percentage"
        gl={{ antialias: true, powerPreference: "high-performance" }}
        camera={{ position: [0, 1.5, 6], fov: 45 }}
        onCreated={handleCreated}
        {...canvasProps}
      >
        <Suspense fallback={null}>
          {children}
          <Preload all />
        </Suspense>
        <AdaptiveDpr />
      </Canvas>

      {lost && (
        <div className="absolute inset-0 bg-background/70 backdrop-blur-sm">
          <Notice
            title="3D view paused"
            body="Your device needed its graphics memory back. It should resume on its own."
            action={
              <button
                type="button"
                onClick={reload}
                className="mt-4 rounded-full border border-border px-4 py-2 text-sm text-foreground hover:border-lantern hover:text-lantern"
              >
                Reload 3D view
              </button>
            }
          />
        </div>
      )}
    </div>
  );
}
