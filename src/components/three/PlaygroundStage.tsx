"use client";

import { useRef, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from "react";
import SceneCanvas from "./SceneCanvas";
import PlaygroundWorld, { type PlaygroundWorldProps } from "./PlaygroundWorld";

export type PlaygroundStageProps = PlaygroundWorldProps & {
  className?: string;
  /** When true (e.g. homepage preview diorama), disables pointer capture & uses lighter GPU settings. */
  preview?: boolean;
  /** When false, pauses WebGL rendering (frameloop="demand") so off-screen canvases use 0% GPU. */
  active?: boolean;
};

/**
 * Full-screen 3D canvas for `/playground` with Roblox-style pointer-drag camera orbit
 * (works with mouse drag and mobile touch swipe) plus mouse-wheel zoom in 3rd-person POV.
 */
export default function PlaygroundStage({ className, preview = false, active = true, ...world }: PlaygroundStageProps) {
  const dragRef = useRef<{ pointerId: number; lastX: number; lastY: number } | null>(null);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (preview || !world.started) return;
    if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 2) return;
    dragRef.current = { pointerId: e.pointerId, lastX: e.clientX, lastY: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (preview) return;
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.lastX;
    const dy = e.clientY - drag.lastY;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;

    const sens = e.pointerType === "touch" ? 0.0075 : 0.0055;
    world.input.current.camYaw -= dx * sens;
    world.input.current.camPitch += dy * sens * 0.85;
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
  };

  const handleWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (preview || !world.started) return;
    world.input.current.camDist += e.deltaY * 0.006;
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onWheel={handleWheel}
      onContextMenu={preview ? undefined : (e) => e.preventDefault()}
      style={{ touchAction: preview ? "auto" : "none" }}
      className={`${preview ? "pointer-events-none" : "cursor-grab active:cursor-grabbing"} ${className ?? ""}`}
    >
      <SceneCanvas
        className="size-full"
        frameloop={active ? "always" : "demand"}
        shadows={!preview}
        dpr={preview ? [1, 1.25] : [1, 1.5]}
        camera={{ position: [0, 14, 23], fov: 45, near: 0.1, far: 300 }}
        gl={{ alpha: true, antialias: true, powerPreference: preview ? "low-power" : "high-performance" }}
      >
        <PlaygroundWorld {...world} preview={preview} />
      </SceneCanvas>
    </div>
  );
}
