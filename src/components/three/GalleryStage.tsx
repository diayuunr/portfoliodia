"use client";

import { Component, useCallback, useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import type { Project } from "@/data/portfolio";
import { useMediaQuery, usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import GalleryScene, { EXIT_LOOP_EXTRA, type GalleryGesture, type GalleryScrollState } from "./GalleryScene";
import SceneCanvas from "./SceneCanvas";

export interface GalleryStageProps {
  projects: readonly Project[];
  activeIndex: number;
  /** Monotonic counter bumped whenever external UI (arrows, dots, filters) commands a jump. */
  jumpToken: number;
  /** False while outside the grand double doors; true once opened to enter the corridor. */
  entered: boolean;
  /** Pauses keyboard walking/looking while the project detail drawer is open. */
  paused?: boolean;
  /** Analog vector from the mobile virtual thumbstick (x: -1 left..+1 right, y: +1 forward..-1 back). */
  mobileJoystick?: { x: number; y: number };
  className?: string;
  onEnter: () => void;
  onExitLoop: () => void;
  onGestureDone?: (gesture: GalleryGesture) => void;
  onSideLookChange?: (lookingAtWall: boolean) => void;
  onActiveChange: (index: number) => void;
  onSelectProject: (project: Project) => void;
  /** Called if WebGL initialization fails so the page can switch to the accessible 2D wall. */
  onWebglError?: () => void;
}

const MAX_YAW = 1.38;
const MAX_PITCH = 0.32;

/**
 * Full-bleed interactive 3D corridor stage with natural first-person controls:
 * - Scroll wheel / trackpad or W / S / ↑ / ↓: walk straight forward & backward down the hall
 * - Click-drag / touch-drag or A / D / ← / →: look left & right (±79°) and up/down (±18°)
 * - Double-click: smoothly re-center gaze straight ahead down the corridor
 */
export default function GalleryStage({
  projects,
  activeIndex,
  jumpToken,
  entered,
  paused = false,
  mobileJoystick = { x: 0, y: 0 },
  className,
  onEnter,
  onExitLoop,
  onGestureDone,
  onSideLookChange,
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
    yaw: 0,
    targetYaw: 0,
    pitch: 0,
    targetPitch: 0,
    dragging: false,
    keys: { forward: false, backward: false, left: false, right: false },
    joystick: { x: 0, y: 0 },
    lastWalkAt: 0,
  });

  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;

  // Sync ONLY explicit external HUD commands (Prev/Next buttons, dots, category filter switch)
  useEffect(() => {
    if (jumpToken === 0) return;
    const s = scrollRef.current;
    const clamped = Math.max(0, Math.min(projects.length - 1, activeIndexRef.current));
    s.target = clamped;
    s.targetYaw = 0;
    s.targetPitch = 0;
    s.lastWalkAt = performance.now();
  }, [jumpToken, projects.length]);

  // Clamp position if project list shrinks after switching categories
  useEffect(() => {
    const maxIdx = Math.max(0, projects.length - 1);
    const s = scrollRef.current;
    if (s.current > maxIdx) s.current = maxIdx;
    if (s.target > maxIdx) s.target = maxIdx;
  }, [projects.length]);

  // Bridge mobile virtual joystick vector into continuous analog corridor walking & looking
  useEffect(() => {
    scrollRef.current.joystick.x = paused ? 0 : mobileJoystick.x;
    scrollRef.current.joystick.y = paused ? 0 : mobileJoystick.y;
    if (!paused && Math.abs(mobileJoystick.y) > 0.01) {
      scrollRef.current.lastWalkAt = performance.now();
    }
  }, [mobileJoystick.x, mobileJoystick.y, paused]);

  // Wheel / trackpad scrolling: opens the grand doors if outside, otherwise walks straight down the hall
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (!entered) {
        if (e.deltaY > 12) onEnter();
        return;
      }
      const step = e.deltaY * 0.0022;
      const s = scrollRef.current;
      const maxWalk = Math.max(0, projects.length - 1) + EXIT_LOOP_EXTRA;
      s.target = Math.max(0, Math.min(maxWalk, s.target + step));
      s.lastWalkAt = performance.now();
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [entered, onEnter, projects.length]);

  // Smooth continuous keyboard walking (W/S/↑/↓) & head-turning (A/D/←/→)
  useEffect(() => {
    const keys = scrollRef.current.keys;
    if (paused) {
      keys.forward = keys.backward = keys.left = keys.right = false;
      return;
    }

    const setKey = (key: string, pressed: boolean): boolean => {
      switch (key) {
        case "w":
        case "W":
        case "ArrowUp":
          if (pressed && !entered) {
            onEnter();
            return true;
          }
          keys.forward = pressed;
          return true;
        case "Enter":
        case " ":
          if (pressed && !entered) {
            onEnter();
            return true;
          }
          return false;
        case "s":
        case "S":
        case "ArrowDown":
          keys.backward = pressed;
          return true;
        case "a":
        case "A":
        case "ArrowLeft":
          keys.left = pressed;
          return true;
        case "d":
        case "D":
        case "ArrowRight":
          keys.right = pressed;
          return true;
        default:
          return false;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (setKey(e.key, true)) e.preventDefault();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      setKey(e.key, false);
    };
    const onBlur = () => {
      keys.forward = keys.backward = keys.left = keys.right = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      onBlur();
    };
  }, [entered, onEnter, paused]);

  // Pointer drag (desktop mouse + mobile touch) turns your head freely left/right & up/down
  const dragOrigin = useRef<{
    x: number;
    y: number;
    startYaw: number;
    startPitch: number;
    moved: boolean;
  } | null>(null);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragOrigin.current = {
      x: e.clientX,
      y: e.clientY,
      startYaw: scrollRef.current.targetYaw,
      startPitch: scrollRef.current.targetPitch,
      moved: false,
    };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const origin = dragOrigin.current;
    if (!origin) return;
    const dx = e.clientX - origin.x;
    const dy = e.clientY - origin.y;
    if (!origin.moved && Math.hypot(dx, dy) < 5) return;

    if (!origin.moved) {
      origin.moved = true;
      scrollRef.current.dragging = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
    }

    const yawSens = isMobile ? 0.0052 : 0.0038;
    const pitchSens = isMobile ? 0.003 : 0.0022;
    scrollRef.current.targetYaw = Math.max(-MAX_YAW, Math.min(MAX_YAW, origin.startYaw + dx * yawSens));
    scrollRef.current.targetPitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, origin.startPitch + dy * pitchSens));
  };

  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const wasDragging = dragOrigin.current?.moved ?? false;
    dragOrigin.current = null;
    if (wasDragging) {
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
        onDoubleClick={() => {
          scrollRef.current.targetYaw = 0;
          scrollRef.current.targetPitch = 0;
        }}
        className={`select-none cursor-grab active:cursor-grabbing ${className ?? ""}`}
        style={{ touchAction: "none" }}
      >
        <SceneCanvas
          onUnavailable={onWebglError}
          shadows={false}
          dpr={isMobile ? [1, 1.5] : [1, 1.75]}
          camera={{ position: [0, 0.24, 4.5], fov: 50 }}
          gl={{ antialias: !isMobile, alpha: false, powerPreference: isMobile ? "low-power" : "high-performance" }}
        >
          <GalleryScene
            projects={projects}
            scrollRef={scrollRef}
            activeIndex={activeIndex}
            entered={entered}
            reducedMotion={reducedMotion}
            quality={isMobile ? "low" : "high"}
            onEnter={onEnter}
            onExitLoop={onExitLoop}
            onGestureDone={onGestureDone}
            onSideLookChange={onSideLookChange}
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
