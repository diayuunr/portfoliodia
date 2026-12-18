"use client";

import { Component, useCallback, useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import type { Project } from "@/data/portfolio";
import { useMediaQuery, usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import GalleryScene, { type GalleryScrollState } from "./GalleryScene";
import SceneCanvas from "./SceneCanvas";

export interface GalleryStageProps {
  projects: readonly Project[];
  activeIndex: number;
  /** Monotonic counter bumped whenever external UI (arrows, dots, filters) commands a jump. */
  jumpToken: number;
  className?: string;
  onActiveChange: (index: number) => void;
  onSelectProject: (project: Project) => void;
  /** Called if WebGL initialization fails so the page can switch to the accessible 2D wall. */
  onWebglError?: () => void;
}

/**
 * Full-bleed interactive 3D gallery stage.
 *
 * Bridges pointer drag, touch swipe, and mouse/trackpad wheel gestures directly
 * into a ref-backed momentum state (`GalleryScrollState`) so Three.js animates
 * at 60 FPS with zero per-frame React re-renders.
 */
export default function GalleryStage({
  projects,
  activeIndex,
  jumpToken,
  className,
  onActiveChange,
  onSelectProject,
  onWebglError,
}: GalleryStageProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const isMobile = useMediaQuery("(max-width: 767px)");
  const reducedMotion = usePrefersReducedMotion();

  const scrollRef = useRef<GalleryScrollState>({
    current: activeIndex,
    target: activeIndex,
    velocity: 0,
    dragging: false,
    lastInputAt: 0,
  });

  // Sync external commands (Prev/Next buttons, dots, keyboard arrows, category filter change).
  useEffect(() => {
    const s = scrollRef.current;
    const clamped = Math.max(0, Math.min(projects.length - 1, activeIndex));
    s.target = clamped;
    s.lastInputAt = performance.now();
  }, [activeIndex, jumpToken, projects.length]);

  // Reset immediately when project list shrinks below current position (e.g. filter switch).
  useEffect(() => {
    const maxIdx = Math.max(0, projects.length - 1);
    const s = scrollRef.current;
    if (s.current > maxIdx) s.current = maxIdx;
    if (s.target > maxIdx) s.target = maxIdx;
  }, [projects.length]);

  // Wheel / trackpad scrolling (vertical OR horizontal) glides the 3D gallery track smoothly.
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const dominant = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const step = dominant * 0.0024;
      const s = scrollRef.current;
      s.target = Math.max(0, Math.min(projects.length - 1, s.target + step));
      s.lastInputAt = performance.now();
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [projects.length]);

  // Pointer drag (desktop mouse + mobile touch swipe) supporting both vertical & horizontal walking.
  const dragOrigin = useRef<{ x: number; y: number; startTarget: number; moved: boolean } | null>(null);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragOrigin.current = {
      x: e.clientX,
      y: e.clientY,
      startTarget: scrollRef.current.target,
      moved: false,
    };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const origin = dragOrigin.current;
    if (!origin) return;
    const dx = e.clientX - origin.x;
    const dy = e.clientY - origin.y;
    const dominant = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
    if (!origin.moved && Math.abs(dominant) < 6) return;

    if (!origin.moved) {
      origin.moved = true;
      scrollRef.current.dragging = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable for this input type
      }
    }

    const sensitivity = isMobile ? 190 : 280;
    const maxIdx = Math.max(0, projects.length - 1);
    scrollRef.current.target = Math.max(0, Math.min(maxIdx, origin.startTarget - dominant / sensitivity));
    scrollRef.current.lastInputAt = performance.now();
  };

  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const wasDragging = dragOrigin.current?.moved ?? false;
    dragOrigin.current = null;
    if (wasDragging) {
      scrollRef.current.lastInputAt = performance.now();
      // Keep `dragging` true briefly so the trailing pointer-up click does not open a drawer
      window.setTimeout(() => {
        scrollRef.current.dragging = false;
      }, 45);
    } else {
      scrollRef.current.dragging = false;
    }
  };

  const handleFocusIndex = useCallback(
    (index: number) => {
      scrollRef.current.target = index;
      scrollRef.current.lastInputAt = performance.now();
      onActiveChange(index);
    },
    [onActiveChange],
  );

  return (
    <GalleryErrorBoundary onError={onWebglError}>
      <div
        ref={wrapperRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className={`select-none cursor-grab active:cursor-grabbing ${className ?? ""}`}
        style={{ touchAction: "none" }}
      >
        <SceneCanvas
          shadows={false}
          dpr={isMobile ? [1, 1.5] : [1, 1.75]}
          camera={{ position: [0.78, 0.24, -1.2], fov: 46 }}
          gl={{ antialias: !isMobile, alpha: false, powerPreference: isMobile ? "low-power" : "high-performance" }}
        >
          <GalleryScene
            projects={projects}
            scrollRef={scrollRef}
            activeIndex={activeIndex}
            reducedMotion={reducedMotion}
            quality={isMobile ? "low" : "high"}
            onActiveChange={onActiveChange}
            onFocusIndex={handleFocusIndex}
            onSelectProject={onSelectProject}
          />
        </SceneCanvas>
      </div>
    </GalleryErrorBoundary>
  );
}

class GalleryErrorBoundary extends Component<
  { children: ReactNode; onError?: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("[GalleryStage] 3D WebGL gallery failed to initialize; switching to classic wall.", error);
    this.props.onError?.();
  }
  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}
