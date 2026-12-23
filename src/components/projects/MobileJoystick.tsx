"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";

export interface JoystickVector {
  /** Horizontal axis in [-1, 1]: -1 = push left, +1 = push right. */
  x: number;
  /** Vertical axis in [-1, 1]: +1 = push up (forward), -1 = push down (backward). */
  y: number;
}

interface MobileJoystickProps {
  /** Called continuously while dragging and reset to `{ x: 0, y: 0 }` on release. */
  onChange: (vector: JoystickVector) => void;
  className?: string;
}

const PAD_SIZE = 112;
const KNOB_SIZE = 46;
const MAX_RADIUS = 34;
const DEADZONE = 0.12;

/**
 * Roblox-style floating virtual analog thumbstick for mobile/tablet 3D gallery navigation.
 *
 * - Push up/down to walk forward/backward down the corridor at proportional speed.
 * - Push left/right to turn your head toward the project paintings & opposite curatorial plaques.
 * - Uses pointer capture + `touch-action: none` so it never conflicts with page scroll or canvas drag.
 */
export default function MobileJoystick({ onChange, className }: MobileJoystickProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const resetStick = useCallback(() => {
    activePointerId.current = null;
    setActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onChange({ x: 0, y: 0 });
  }, [onChange]);

  // Ensure movement always stops cleanly if the joystick unmounts while held.
  useEffect(() => () => onChange({ x: 0, y: 0 }), [onChange]);

  const updateFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const pad = padRef.current;
      if (!pad) return;
      const rect = pad.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const rawDx = clientX - centerX;
      const rawDy = clientY - centerY;
      const dist = Math.hypot(rawDx, rawDy);
      const clampedDist = Math.min(dist, MAX_RADIUS);
      const angle = Math.atan2(rawDy, rawDx);

      const offsetX = dist > 0 ? Math.cos(angle) * clampedDist : 0;
      const offsetY = dist > 0 ? Math.sin(angle) * clampedDist : 0;
      setKnobOffset({ x: offsetX, y: offsetY });

      const normX = offsetX / MAX_RADIUS;
      // Invert Y so pushing UP produces positive forward motion (+1)
      const normY = -offsetY / MAX_RADIUS;
      const magnitude = Math.hypot(normX, normY);

      if (magnitude < DEADZONE) {
        onChange({ x: 0, y: 0 });
        return;
      }

      // Rescale smoothly from deadzone edge to 1.0 for fine control
      const scaledMag = Math.min(1, (magnitude - DEADZONE) / (1 - DEADZONE));
      const scale = scaledMag / magnitude;
      onChange({
        x: Math.max(-1, Math.min(1, normX * scale)),
        y: Math.max(-1, Math.min(1, normY * scale)),
      });
    },
    [onChange],
  );

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    activePointerId.current = e.pointerId;
    setActive(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    resetStick();
  };

  return (
    <div className={`flex flex-col items-center gap-1.5 select-none ${className ?? ""}`}>
      <div
        ref={padRef}
        role="application"
        aria-label="Virtual movement joystick. Drag up or down to walk, left or right to look around."
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onContextMenu={(e) => e.preventDefault()}
        style={{ width: PAD_SIZE, height: PAD_SIZE, touchAction: "none" }}
        className={`relative grid place-items-center rounded-full border backdrop-blur-md transition-[border-color,box-shadow,background-color] duration-200 ${
          active
            ? "border-lantern/75 bg-[#161210]/85 shadow-[0_0_28px_-4px_var(--lantern-glow)]"
            : "border-white/20 bg-[#161210]/68 shadow-lifted"
        }`}
      >
        {/* Subtle inner guide ring */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-3 rounded-full border border-dashed border-white/12"
        />

        {/* Directional ticks so movement is instantly obvious */}
        <ChevronUp
          aria-hidden
          className={`pointer-events-none absolute top-1.5 size-3.5 transition-colors ${
            knobOffset.y < -8 ? "text-lantern" : "text-cream/40"
          }`}
        />
        <ChevronDown
          aria-hidden
          className={`pointer-events-none absolute bottom-1.5 size-3.5 transition-colors ${
            knobOffset.y > 8 ? "text-lantern" : "text-cream/40"
          }`}
        />
        <ChevronLeft
          aria-hidden
          className={`pointer-events-none absolute left-1.5 size-3.5 transition-colors ${
            knobOffset.x < -8 ? "text-lantern" : "text-cream/40"
          }`}
        />
        <ChevronRight
          aria-hidden
          className={`pointer-events-none absolute right-1.5 size-3.5 transition-colors ${
            knobOffset.x > 8 ? "text-lantern" : "text-cream/40"
          }`}
        />

        {/* Movable analog thumb knob */}
        <span
          aria-hidden
          style={{
            width: KNOB_SIZE,
            height: KNOB_SIZE,
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
          className={`pointer-events-none block rounded-full border border-white/35 bg-linear-to-br from-lantern via-ember to-lantern-deep shadow-[0_6px_18px_rgba(0,0,0,0.55),inset_0_2px_4px_rgba(255,255,255,0.4)] ${
            active ? "scale-95" : "transition-transform duration-150 ease-out"
          }`}
        />
      </div>

      <span className="rounded-full bg-[#161210]/75 px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.18em] text-cream/75 backdrop-blur-sm">
        Move &amp; Look
      </span>
    </div>
  );
}
