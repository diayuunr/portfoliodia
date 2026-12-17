"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, type Mesh, type MeshBasicMaterial, type Object3D } from "three";

/**
 * Procedural "alive" behaviour shared by the primitive avatar and any loaded .glb:
 * floating, breathing, blinking, a greeting wave, and head/body tracking that
 * follows the cursor anywhere on the page (not only over the canvas), so the
 * character reacts while visitors read the text beside it.
 *
 * Every target is optional: a .glb without a wave arm gets a happy hop instead.
 */
export interface RigTargets {
  root: RefObject<Object3D | null>;
  head: RefObject<Object3D | null>;
  torso?: RefObject<Object3D | null>;
  waveArm?: RefObject<Object3D | null>;
  eyes?: RefObject<Object3D | null>;
  shadow?: RefObject<Mesh | null>;
}

export interface RigOptions {
  reducedMotion?: boolean;
  /** Wave once shortly after the scene appears. */
  greet?: boolean;
  /** Resting arm angle (radians around Z) the wave returns to. */
  armRest?: number;
}

const WAVE_SECONDS = 1.9;
const IDLE_AFTER_MS = 3500;

export function useCharacterRig(targets: RigTargets, options: RigOptions = {}) {
  const { reducedMotion = false, greet = true, armRest = 0.18 } = options;
  const gl = useThree((s) => s.gl);

  const pointer = useRef({ x: 0, y: 0, lastMove: -Infinity });
  const elapsed = useRef(0);
  const waveStart = useRef<number | null>(null);
  const blink = useRef({ next: 2.2, until: 0 });

  // Track the mouse across the whole window, relative to the canvas centre.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return; // touch devices keep the idle look-around
      const r = gl.domElement.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height * 0.35; // roughly head height
      pointer.current.x = MathUtils.clamp((e.clientX - cx) / (window.innerWidth / 2), -1, 1);
      pointer.current.y = MathUtils.clamp(-(e.clientY - cy) / (window.innerHeight / 2), -1, 1);
      pointer.current.lastMove = performance.now();
    };
    const onLeave = () => (pointer.current.lastMove = -Infinity);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("mouseleave", onLeave);
    };
  }, [gl]);

  const wave = useCallback(() => {
    if (waveStart.current !== null) return; // let the current wave finish
    waveStart.current = elapsed.current;
  }, []);

  useEffect(() => {
    if (!greet || reducedMotion) return;
    const id = window.setTimeout(wave, 900);
    return () => window.clearTimeout(id);
  }, [greet, reducedMotion, wave]);

  useFrame((state, rawDelta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(rawDelta, 0.1);
    elapsed.current = t;
    const motion = reducedMotion ? 0 : 1;

    // Where to look: the cursor, or a slow idle glance when there is none.
    const idle = performance.now() - pointer.current.lastMove > IDLE_AFTER_MS;
    const lookX = idle ? Math.sin(t * 0.35) * 0.35 * motion : pointer.current.x;
    const lookY = idle ? Math.sin(t * 0.5 + 1) * 0.12 * motion : pointer.current.y;
    const follow = reducedMotion ? 2.5 : 6;

    // Wave timing (0 → 1 → 0 envelope).
    let waveAmt = 0;
    let waveT = 0;
    if (waveStart.current !== null) {
      waveT = t - waveStart.current;
      if (waveT >= WAVE_SECONDS) waveStart.current = null;
      else waveAmt = Math.min(1, waveT / 0.25) * Math.min(1, (WAVE_SECONDS - waveT) / 0.35);
    }

    const head = targets.head.current;
    if (head) {
      head.rotation.y = MathUtils.damp(head.rotation.y, lookX * 0.65, follow, dt);
      head.rotation.x = MathUtils.damp(head.rotation.x, -lookY * 0.35, follow, dt);
      // A friendly head tilt while waving.
      head.rotation.z = MathUtils.damp(head.rotation.z, -lookX * 0.08 - waveAmt * 0.12, follow, dt);
    }

    const root = targets.root.current;
    let lift = 0;
    if (root) {
      root.rotation.y = MathUtils.damp(root.rotation.y, lookX * 0.28, 3, dt);
      lift = Math.sin(t * 1.2) * 0.05 * motion;
      // No wave arm (e.g. a .glb without one): do a small hop instead.
      if (!targets.waveArm?.current && waveAmt > 0) lift += Math.sin((waveT / WAVE_SECONDS) * Math.PI) * 0.18;
      root.position.y = lift;
    }

    const torso = targets.torso?.current;
    if (torso) {
      const b = Math.sin(t * 2.1) * motion;
      torso.scale.set(1 - b * 0.012, 1 + b * 0.028, 1 - b * 0.012);
    }

    const arm = targets.waveArm?.current;
    if (arm) {
      const target = MathUtils.lerp(armRest, 2.55, waveAmt) + Math.sin(waveT * 13) * 0.32 * waveAmt;
      arm.rotation.z = waveAmt > 0 ? target : MathUtils.damp(arm.rotation.z, armRest, 8, dt);
    }

    const eyes = targets.eyes?.current;
    if (eyes) {
      if (t > blink.current.next) {
        blink.current.until = t + 0.12;
        blink.current.next = t + 2.4 + Math.random() * 3;
      }
      eyes.scale.y = t < blink.current.until ? 0.12 : MathUtils.damp(eyes.scale.y, 1, 25, dt);
    }

    const shadow = targets.shadow?.current;
    if (shadow) {
      const s = 1 - lift * 1.6;
      shadow.scale.set(s, s, s);
      (shadow.material as MeshBasicMaterial).opacity = 0.42 - lift * 0.8;
    }
  });

  return { wave };
}
