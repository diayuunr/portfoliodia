"use client";

import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Sparkles, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { projects } from "@/data/portfolio";
import { LANDMARKS, type Landmark, type LandmarkId } from "@/components/playground/landmarks";

/* -------------------------------------------------------------------------- */
/*  Shared state with the DOM layer                                           */
/* -------------------------------------------------------------------------- */

/** Written by the keyboard / joystick / pointer camera drag, read every frame. */
export interface PlayInput {
  keys: Set<string>;
  /** Virtual joystick, -1..1 (y = forward). */
  joy: { x: number; y: number };
  /** True when the player presses Space or the mobile Jump button. */
  jump?: boolean;
  /** Target horizontal camera orbit angle in radians (0 = looking down -Z). */
  camYaw: number;
  /** Target vertical camera pitch angle in radians. */
  camPitch: number;
  /** Target 3rd-person camera zoom distance. */
  camDist: number;
}

/** Written every frame, read by the minimap. */
export interface PlayerState {
  x: number;
  z: number;
  yaw: number;
}

export interface PlaygroundWorldProps {
  input: MutableRefObject<PlayInput>;
  player: MutableRefObject<PlayerState>;
  started: boolean;
  discovered: ReadonlySet<LandmarkId>;
  /** Camera point-of-view mode: classic Roblox 3rd-person orbit or 1st-person eyes view. */
  pov?: "third" | "first";
  /** When true (homepage preview), renders transparent studio backdrop with no blue sky dome. */
  preview?: boolean;
  onNear: (id: LandmarkId | null) => void;
  reducedMotion?: boolean;
}

/* -------------------------------------------------------------------------- */
/*  World constants                                                           */
/* -------------------------------------------------------------------------- */

const ISLAND_R = 13;
const PLAY_R = 11.6;
const TRIGGER_R = 2.7;
const PEDESTAL_R = 1.15;
const PLAYER_R = 0.4;
const WALK = 4.6;
const RUN = 7.4;
const JUMP_VEL = 9.4;
const GRAVITY = 26;
const GROUND_Y = 0.3;

const TREES: ReadonlyArray<readonly [number, number, number]> = [
  [-10.2, -4.5, 1.1], [-9.4, 3.6, 0.9], [-4.5, 10.1, 1.2], [3.2, 10.6, 1], [9.8, 5.2, 1.15],
  [10.4, -3.2, 0.95], [5.6, -9.9, 1.05], [-5.8, -9.6, 0.9], [-11.3, 0.4, 0.8], [0.6, -11.4, 0.85],
];
const ROCKS: ReadonlyArray<readonly [number, number, number]> = [
  [-3.6, 3.9, 0.45], [4.4, 2.6, 0.35], [2.2, -4.4, 0.3], [-4.8, -2.2, 0.4], [8.6, 8.2, 0.55], [-8.8, -7.8, 0.5],
];
const LANTERNS: ReadonlyArray<readonly [number, number]> = [
  [2.9, 2.9], [-2.9, 2.9], [2.9, -2.9], [-2.9, -2.9],
];

/** Everything the player bumps into, as circles (x, z, radius). */
const OBSTACLES: ReadonlyArray<readonly [number, number, number]> = [
  ...LANDMARKS.map((l) => [l.position[0], l.position[1], PEDESTAL_R] as const),
  ...TREES.map(([x, z, s]) => [x, z, 0.45 * s] as const),
  ...ROCKS.map(([x, z, s]) => [x, z, s * 1.1] as const),
  ...LANTERNS.map(([x, z]) => [x, z, 0.18] as const),
];

const damp = (k: number, dt: number) => 1 - Math.exp(-k * dt);

/* -------------------------------------------------------------------------- */
/*  World                                                                     */
/* -------------------------------------------------------------------------- */

export default function PlaygroundWorld({
  input,
  player,
  started,
  discovered,
  pov = "third",
  preview = false,
  onNear,
  reducedMotion = false,
}: PlaygroundWorldProps) {
  const avatar = useRef<THREE.Group>(null);
  const vel = useRef(new THREE.Vector2());
  const jumpY = useRef(0);
  const jumpVy = useRef(0);
  const camYaw = useRef(0);
  const camPitch = useRef(0.46);
  const camDist = useRef(10.5);
  const animState = useRef({ speed: 0, phase: 0, airborne: false });
  const nearRef = useRef<LandmarkId | null>(null);
  const lookAt = useRef(new THREE.Vector3(0, 0, 0));
  // Reusable scratch vectors so useFrame performs zero per-frame heap allocations (no GC stutters).
  const desiredPosRef = useRef(new THREE.Vector3());
  const desiredTargetRef = useRef(new THREE.Vector3());
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const p = player.current;

    // 0. Smooth camera orbit rotation (Q/E keys + pointer drag)
    if (started) {
      const k = input.current.keys;
      const camTurn = (k.has("camLeft") ? 1 : 0) - (k.has("camRight") ? 1 : 0);
      if (camTurn !== 0) {
        input.current.camYaw += camTurn * 2.1 * dt;
      }
      const minPitch = pov === "first" ? -0.45 : 0.14;
      const maxPitch = pov === "first" ? 0.55 : 1.08;
      input.current.camPitch = THREE.MathUtils.clamp(input.current.camPitch, minPitch, maxPitch);
      input.current.camDist = THREE.MathUtils.clamp(input.current.camDist, 4.5, 16);
    }

    camYaw.current += (input.current.camYaw - camYaw.current) * damp(12, dt);
    camPitch.current += (input.current.camPitch - camPitch.current) * damp(12, dt);
    camDist.current += (input.current.camDist - camDist.current) * damp(10, dt);

    // 1. Camera-relative input → world XZ velocity (W/Up always walks where camera is facing!)
    let ix = 0;
    let iy = 0;
    let run = false;
    if (started) {
      const k = input.current.keys;
      ix = (k.has("right") ? 1 : 0) - (k.has("left") ? 1 : 0) + input.current.joy.x;
      iy = (k.has("up") ? 1 : 0) - (k.has("down") ? 1 : 0) + input.current.joy.y;
      run = k.has("run") || Math.hypot(input.current.joy.x, input.current.joy.y) > 0.92;

      // Roblox-style jump when grounded
      const wantsJump = k.has("jump") || Boolean(input.current.jump);
      if (wantsJump && jumpY.current <= 0.001) {
        jumpVy.current = JUMP_VEL;
      }
    }
    const len = Math.hypot(ix, iy);
    if (len > 1) {
      ix /= len;
      iy /= len;
    }

    const sinY = Math.sin(camYaw.current);
    const cosY = Math.cos(camYaw.current);
    // Forward = (-sinY, -cosY), Right = (cosY, -sinY)
    const worldDirX = -sinY * iy + cosY * ix;
    const worldDirZ = -cosY * iy - sinY * ix;

    const speed = run ? RUN : WALK;
    const v = vel.current;
    v.x += (worldDirX * speed - v.x) * damp(len > 0.05 ? 9 : 7, dt);
    v.y += (worldDirZ * speed - v.y) * damp(len > 0.05 ? 9 : 7, dt);

    // 1b. Vertical jump physics
    if (jumpY.current > 0 || jumpVy.current > 0) {
      jumpY.current += jumpVy.current * dt;
      jumpVy.current -= GRAVITY * dt;
      if (jumpY.current <= 0) {
        jumpY.current = 0;
        jumpVy.current = 0;
      }
    }

    // 2. Move, then resolve collisions.
    p.x += v.x * dt;
    p.z += v.y * dt;
    for (const [ox, oz, r] of OBSTACLES) {
      const dx = p.x - ox;
      const dz = p.z - oz;
      const d = Math.hypot(dx, dz);
      const min = r + PLAYER_R;
      if (d < min && d > 1e-4) {
        p.x = ox + (dx / d) * min;
        p.z = oz + (dz / d) * min;
      }
    }
    const fromCenter = Math.hypot(p.x, p.z);
    if (fromCenter > PLAY_R) {
      p.x *= PLAY_R / fromCenter;
      p.z *= PLAY_R / fromCenter;
    }

    // 3. Face the walking direction (or camera gaze in 1st-person POV).
    const moving = v.length();
    if (pov === "first") {
      p.yaw = camYaw.current + Math.PI;
    } else if (moving > 0.25) {
      const target = Math.atan2(v.x, v.y);
      let diff = target - p.yaw;
      diff = ((((diff + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
      p.yaw += diff * damp(12, dt);
    }

    // 4. Place the custom Roblox avatar and feed walk/jump animation state.
    const a = avatar.current;
    if (a) {
      a.position.set(p.x, GROUND_Y + jumpY.current, p.z);
      a.rotation.y = p.yaw;
      a.visible = pov !== "first";
    }
    animState.current.speed = reducedMotion ? 0 : Math.min(1, moving / WALK);
    animState.current.phase += dt * (4.5 + moving * 2.4);
    animState.current.airborne = jumpY.current > 0.05;

    // 5. Which landmark are we standing at?
    let near: LandmarkId | null = null;
    let best = TRIGGER_R;
    for (const l of LANDMARKS) {
      const d = Math.hypot(p.x - l.position[0], p.z - l.position[1]);
      if (d < best) {
        best = d;
        near = l.id;
      }
    }
    if (near !== nearRef.current) {
      nearRef.current = near;
      onNear(near);
    }

    // 6. Camera: slow orbit before start → rotatable 3rd-person OR 1st-person POV once playing.
    const portrait = size.width < size.height;
    const desiredPos = desiredPosRef.current;
    const desiredTarget = desiredTargetRef.current;

    if (preview) {
      const t = reducedMotion ? 0.55 : state.clock.elapsedTime * 0.14;
      const r = 34;
      desiredPos.set(Math.sin(t) * r, 22, Math.cos(t) * r);
      desiredTarget.set(0, -0.6, 0);
      camera.position.lerp(desiredPos, damp(3, dt));
      lookAt.current.lerp(desiredTarget, damp(4, dt));
    } else if (!started && !reducedMotion) {
      const t = state.clock.elapsedTime * 0.08;
      const r = portrait ? 30 : 23;
      desiredPos.set(Math.sin(t) * r, portrait ? 19 : 14, Math.cos(t) * r);
      desiredTarget.set(0, 0, 0);
      camera.position.lerp(desiredPos, damp(2, dt));
      lookAt.current.lerp(desiredTarget, damp(3, dt));
    } else if (pov === "first") {
      const eyeY = GROUND_Y + 1.62 + jumpY.current;
      desiredPos.set(p.x, eyeY, p.z);
      const lookPitch = THREE.MathUtils.clamp(camPitch.current - 0.35, -0.5, 0.5);
      desiredTarget.set(
        p.x - Math.sin(camYaw.current) * 6 * Math.cos(lookPitch),
        eyeY - Math.sin(lookPitch) * 6,
        p.z - Math.cos(camYaw.current) * 6 * Math.cos(lookPitch),
      );
      camera.position.lerp(desiredPos, damp(18, dt));
      lookAt.current.lerp(desiredTarget, damp(18, dt));
    } else {
      const dist = portrait ? camDist.current * 1.2 : camDist.current;
      const horiz = dist * Math.cos(camPitch.current);
      const vert = dist * Math.sin(camPitch.current);
      const targetY = GROUND_Y + 1.15 + jumpY.current;
      desiredPos.set(
        p.x + Math.sin(camYaw.current) * horiz,
        Math.max(1.2, targetY + vert),
        p.z + Math.cos(camYaw.current) * horiz,
      );
      desiredTarget.set(p.x, targetY, p.z);
      camera.position.lerp(desiredPos, damp(started ? 10 : 20, dt));
      lookAt.current.lerp(desiredTarget, damp(12, dt));
    }
    camera.lookAt(lookAt.current);
  });

  return (
    <>
      {!preview && <Sky />}
      {!preview && <fog attach="fog" args={["#bfe0ff", 38, 92]} />}
      <hemisphereLight args={[preview ? "#fff3de" : "#ffffff", preview ? "#3a2e25" : "#5a7a48", 1.15]} />
      <directionalLight
        position={[10, 18, 8]}
        intensity={1.75}
        color="#fff9eb"
        castShadow={!preview}
        shadow-mapSize={preview ? [512, 512] : [1024, 1024]}
        shadow-camera-left={-15}
        shadow-camera-right={15}
        shadow-camera-top={15}
        shadow-camera-bottom={-15}
        shadow-bias={-0.0006}
      />

      <Island />
      {TREES.map(([x, z, s], i) => (
        <Tree key={i} position={[x, 0.3, z]} scale={s} tint={i % 3} />
      ))}
      {ROCKS.map(([x, z, s], i) => (
        <mesh key={i} position={[x, 0.3 + s * 0.36, z]} scale={[s * 1.15, s * 0.75, s]} rotation={[0, i * 0.9, 0]} castShadow={!preview} receiveShadow={!preview}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#9ea4ab" roughness={0.82} />
        </mesh>
      ))}
      {LANTERNS.map(([x, z], i) => (
        <Lantern key={i} position={[x, 0.3, z]} />
      ))}
      {!preview && <Clouds reducedMotion={reducedMotion} />}
      {!reducedMotion && (
        <Sparkles count={preview ? 18 : 40} scale={[24, 6, 24]} position={[0, 3, 0]} size={2.6} speed={0.28} color="#fff7cc" opacity={0.75} />
      )}

      {LANDMARKS.map((l) => (
        <LandmarkPedestal key={l.id} landmark={l} found={discovered.has(l.id)} reducedMotion={reducedMotion} />
      ))}

      <group ref={avatar}>
        <RobloxAvatar animState={animState} />
      </group>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  Classic Roblox Procedural Textures (Studded Grass, SpawnLocation, Face)   */
/* -------------------------------------------------------------------------- */

/** Generates a classic embossed Roblox plastic-studs grass texture. */
function useStuddedGrassTexture(): THREE.CanvasTexture | null {
  const texture = useMemo(() => {
    try {
      if (typeof document === "undefined") return null;
      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      ctx.fillStyle = "#4eb34a";
      ctx.fillRect(0, 0, size, size);

      const cell = 32;
      for (let y = 0; y < size; y += cell) {
        for (let x = 0; x < size; x += cell) {
          // Subtle tile bevel
          ctx.strokeStyle = "rgba(38, 112, 36, 0.22)";
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);

          // Embossed circular Roblox stud
          ctx.fillStyle = "rgba(34, 98, 32, 0.35)";
          ctx.beginPath();
          ctx.arc(x + cell / 2 + 1, y + cell / 2 + 1.5, 7.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#5cc657";
          ctx.beginPath();
          ctx.arc(x + cell / 2, y + cell / 2, 7.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
          ctx.beginPath();
          ctx.arc(x + cell / 2 - 1.5, y + cell / 2 - 1.5, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(9, 9);
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      return tex;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

/** Generates the iconic grey Roblox SpawnLocation decal with the white sun/star emblem. */
function useSpawnDecalTexture(): THREE.CanvasTexture | null {
  const texture = useMemo(() => {
    try {
      if (typeof document === "undefined") return null;
      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      ctx.fillStyle = "#a3a9b0";
      ctx.fillRect(0, 0, size, size);

      ctx.strokeStyle = "#777d85";
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, size - 20, size - 20);

      // Iconic white SpawnLocation ring + rays
      ctx.strokeStyle = "#ffffff";
      ctx.fillStyle = "#ffffff";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(128, 128, 56, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(128, 128, 18, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(128 + Math.cos(a) * 68, 128 + Math.sin(a) * 68);
        ctx.lineTo(128 + Math.cos(a) * 94, 128 + Math.sin(a) * 94);
        ctx.stroke();
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      return tex;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

/** Generates Diayu's custom anime-style Roblox face decal (big slate eyes, rosy blush, soft bangs). */
function useRobloxFaceTexture(): THREE.CanvasTexture | null {
  const texture = useMemo(() => {
    try {
      if (typeof document === "undefined") return null;
      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      // Warm fair peach skin base
      ctx.fillStyle = "#f2d3be";
      ctx.fillRect(0, 0, size, size);

      // Soft peach-pink blush gradients under both eyes
      const drawBlush = (cx: number, cy: number) => {
        const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
        g.addColorStop(0, "rgba(228, 134, 134, 0.55)");
        g.addColorStop(1, "rgba(228, 134, 134, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, 34, 0, Math.PI * 2);
        ctx.fill();
      };
      drawBlush(68, 162);
      drawBlush(188, 162);

      // Large expressive anime eyes (slate-grey irises + thick dark lashes + bright catchlights)
      const drawEye = (cx: number, cy: number, flip: number) => {
        // Sclera
        ctx.fillStyle = "#fcfaf8";
        ctx.beginPath();
        ctx.ellipse(cx, cy, 30, 22, 0, 0, Math.PI * 2);
        ctx.fill();

        // Slate-blue/grey gradient iris
        const ig = ctx.createLinearGradient(cx, cy - 18, cx, cy + 18);
        ig.addColorStop(0, "#242830");
        ig.addColorStop(0.5, "#596373");
        ig.addColorStop(1, "#9aa3b0");
        ctx.fillStyle = ig;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 2, 20, 18, 0, 0, Math.PI * 2);
        ctx.fill();

        // Pupil
        ctx.fillStyle = "#191c22";
        ctx.beginPath();
        ctx.ellipse(cx, cy + 1, 10, 9, 0, 0, Math.PI * 2);
        ctx.fill();

        // Crisp white highlight dots
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(cx - 7 * flip, cy - 6, 4.5, 0, Math.PI * 2);
        ctx.arc(cx + 8 * flip, cy + 7, 2.2, 0, Math.PI * 2);
        ctx.fill();

        // Thick curved upper lash line
        ctx.strokeStyle = "#1f1b1d";
        ctx.lineWidth = 7;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(cx - 32, cy - 5);
        ctx.quadraticCurveTo(cx, cy - 26, cx + 32, cy - 5);
        ctx.stroke();

        // Subtle lower lash shadow
        ctx.strokeStyle = "rgba(45, 34, 38, 0.45)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cx - 20, cy + 21);
        ctx.quadraticCurveTo(cx, cy + 25, cx + 20, cy + 21);
        ctx.stroke();
      };
      drawEye(76, 134, 1);
      drawEye(180, 134, -1);

      // Tiny cute neutral/pouty mouth
      ctx.strokeStyle = "#6e4640";
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(128, 198, 9, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();

      // Painted silver-white wispy bangs with burgundy shadowed tips across the forehead
      const bangCount = 9;
      for (let i = 0; i < bangCount; i++) {
        const bx = (i / bangCount) * size;
        const bw = size / bangCount + 6;
        const bh = 68 + (i % 2 === 0 ? 14 : 4);
        const bg = ctx.createLinearGradient(bx, 0, bx, bh);
        bg.addColorStop(0, "#ede6ea");
        bg.addColorStop(0.68, "#dfd5dc");
        bg.addColorStop(1, "#6b2230");
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(bx - 2, 0);
        ctx.lineTo(bx + bw, 0);
        ctx.lineTo(bx + bw * 0.55, bh);
        ctx.closePath();
        ctx.fill();
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      return tex;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

/** Generates subtle washed-charcoal Y2K baggy jeans texture with knee straps & burgundy accents. */
function useBaggyJeansTexture(): THREE.CanvasTexture | null {
  const texture = useMemo(() => {
    try {
      if (typeof document === "undefined") return null;
      const size = 128;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      // Washed dark charcoal denim base (never pure #000000)
      const g = ctx.createLinearGradient(0, 0, size, size);
      g.addColorStop(0, "#2f323b");
      g.addColorStop(0.5, "#24262e");
      g.addColorStop(1, "#2c2e38");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);

      // Subtle vertical denim fade streaks
      ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
      for (let x = 8; x < size; x += 18) {
        ctx.fillRect(x, 0, 5, size);
      }

      // Studded waistband detail at top
      ctx.fillStyle = "#1c1e24";
      ctx.fillRect(0, 0, size, 12);
      ctx.fillStyle = "#9aa0ac";
      for (let x = 6; x < size; x += 10) {
        ctx.fillRect(x, 4, 3, 3);
      }

      // Burgundy graphic accent patch
      ctx.fillStyle = "rgba(118, 32, 46, 0.65)";
      ctx.beginPath();
      ctx.moveTo(22, 44);
      ctx.lineTo(54, 36);
      ctx.lineTo(48, 72);
      ctx.lineTo(20, 64);
      ctx.closePath();
      ctx.fill();

      // Horizontal slate-grey cargo/knee strap band
      ctx.fillStyle = "#484c59";
      ctx.fillRect(0, 68, size, 10);
      ctx.fillStyle = "#2b2d36";
      ctx.fillRect(0, 72, size, 2);

      // Dark platform shoe cuff at very bottom
      ctx.fillStyle = "#191a20";
      ctx.fillRect(0, size - 16, size, 16);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      return tex;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

/**
 * Custom stylized Roblox avatar modeled directly from Diayu's reference look:
 * - Primary silhouette trait: puffed deep burgundy beret with side heart charm + long
 *   silver-white/burgundy ombre hair framing the face and swaying with motion.
 * - Value structure: dark washed charcoal wide-leg baggy jeans anchoring the lower body,
 *   deep wine-red ruffled crop top + warm fair skin on the upper torso, and high-contrast
 *   expressive anime face on the head.
 * - Matte roughness across fabrics (no glossy plastic AI sheen).
 */
function RobloxAvatar({
  animState,
}: {
  animState: MutableRefObject<{ speed: number; phase: number; airborne: boolean }>;
}) {
  const faceMap = useRobloxFaceTexture();
  const jeansMap = useBaggyJeansTexture();
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftHairRef = useRef<THREE.Group>(null);
  const rightHairRef = useRef<THREE.Group>(null);
  const backHairRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const { speed, phase, airborne } = animState.current;
    const swing = Math.sin(phase) * 0.68 * speed;

    if (leftLegRef.current) leftLegRef.current.rotation.x = airborne ? 0.32 : swing;
    if (rightLegRef.current) rightLegRef.current.rotation.x = airborne ? -0.32 : -swing;

    const targetLeftArm = airborne ? -2.35 : -swing * 0.8;
    const targetRightArm = airborne ? -2.35 : swing * 0.8;
    if (leftArmRef.current) {
      leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, targetLeftArm, damp(14, dt));
    }
    if (rightArmRef.current) {
      rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, targetRightArm, damp(14, dt));
    }

    // Secondary hair sway animation that trails behind walking & jumping
    const hairLag = airborne ? 0.24 : 0.06 + speed * 0.14;
    const hairSway = Math.sin(phase - 0.6) * 0.07 * speed;
    if (leftHairRef.current) {
      leftHairRef.current.rotation.x = THREE.MathUtils.lerp(leftHairRef.current.rotation.x, hairLag, damp(10, dt));
      leftHairRef.current.rotation.z = THREE.MathUtils.lerp(leftHairRef.current.rotation.z, 0.05 + hairSway, damp(10, dt));
    }
    if (rightHairRef.current) {
      rightHairRef.current.rotation.x = THREE.MathUtils.lerp(rightHairRef.current.rotation.x, hairLag, damp(10, dt));
      rightHairRef.current.rotation.z = THREE.MathUtils.lerp(rightHairRef.current.rotation.z, -0.05 + hairSway, damp(10, dt));
    }
    if (backHairRef.current) {
      backHairRef.current.rotation.x = THREE.MathUtils.lerp(backHairRef.current.rotation.x, hairLag * 1.15, damp(10, dt));
    }

    if (torsoRef.current) {
      torsoRef.current.position.y = airborne ? 0 : Math.abs(Math.sin(phase)) * 0.055 * speed;
    }
  });

  return (
    <group ref={torsoRef}>
      {/* Wide-leg Y2K Charcoal Baggy Jeans (A-line flare silhouette + dark platform shoes) */}
      <group ref={leftLegRef} position={[-0.19, 0.68, 0]} rotation={[0, 0, -0.06]}>
        <mesh position={[0, -0.34, 0]} castShadow>
          <boxGeometry args={[0.36, 0.68, 0.36]} />
          <meshStandardMaterial
            color={jeansMap ? "#ffffff" : "#272930"}
            map={jeansMap ?? undefined}
            roughness={0.86}
            metalness={0.04}
          />
        </mesh>
      </group>
      <group ref={rightLegRef} position={[0.19, 0.68, 0]} rotation={[0, 0, 0.06]}>
        <mesh position={[0, -0.34, 0]} castShadow>
          <boxGeometry args={[0.36, 0.68, 0.36]} />
          <meshStandardMaterial
            color={jeansMap ? "#ffffff" : "#272930"}
            map={jeansMap ?? undefined}
            roughness={0.86}
            metalness={0.04}
          />
        </mesh>
      </group>

      {/* Waistband bridge connecting baggy jeans cleanly */}
      <mesh position={[0, 0.69, 0]} castShadow>
        <boxGeometry args={[0.58, 0.14, 0.34]} />
        <meshStandardMaterial color="#23252c" roughness={0.85} />
      </mesh>

      {/* Warm fair midriff + shoulders base */}
      <mesh position={[0, 0.99, 0]} castShadow>
        <boxGeometry args={[0.48, 0.52, 0.3]} />
        <meshStandardMaterial color="#f2d3be" roughness={0.78} />
      </mesh>

      {/* Deep Burgundy Ruffled Lace Camisole Crop Top */}
      <mesh position={[0, 1.03, 0.01]} castShadow>
        <boxGeometry args={[0.52, 0.38, 0.33]} />
        <meshStandardMaterial color="#5c1a25" roughness={0.82} />
      </mesh>
      {/* Layered ruffle hem detail at bottom of crop top */}
      <mesh position={[0, 0.84, 0.025]} castShadow>
        <boxGeometry args={[0.54, 0.08, 0.34]} />
        <meshStandardMaterial color="#46111a" roughness={0.85} />
      </mesh>
      {/* Thin burgundy spaghetti straps */}
      <mesh position={[-0.16, 1.24, 0.02]}>
        <boxGeometry args={[0.04, 0.1, 0.32]} />
        <meshStandardMaterial color="#5c1a25" roughness={0.82} />
      </mesh>
      <mesh position={[0.16, 1.24, 0.02]}>
        <boxGeometry args={[0.04, 0.1, 0.32]} />
        <meshStandardMaterial color="#5c1a25" roughness={0.82} />
      </mesh>

      {/* Slim Fair-Skin Arms with subtle Roblox silhouette */}
      <group ref={leftArmRef} position={[-0.36, 1.19, 0]} rotation={[0, 0, 0.08]}>
        <mesh position={[0, -0.25, 0]} castShadow>
          <boxGeometry args={[0.17, 0.54, 0.19]} />
          <meshStandardMaterial color="#f2d3be" roughness={0.76} />
        </mesh>
      </group>
      <group ref={rightArmRef} position={[0.36, 1.19, 0]} rotation={[0, 0, -0.08]}>
        <mesh position={[0, -0.25, 0]} castShadow>
          <boxGeometry args={[0.17, 0.54, 0.19]} />
          <meshStandardMaterial color="#f2d3be" roughness={0.76} />
        </mesh>
      </group>

      {/* Neck */}
      <mesh position={[0, 1.3, 0]}>
        <cylinderGeometry args={[0.09, 0.1, 0.12, 10]} />
        <meshStandardMaterial color="#f2d3be" roughness={0.78} />
      </mesh>

      {/* Expressive Rounded Chibi Roblox Head (~1/3 total height) */}
      <group position={[0, 1.58, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.56, 0.52, 0.52]} />
          <meshStandardMaterial color="#f2d3be" roughness={0.76} />
        </mesh>

        {/* Painted Anime Face + Silver-White/Burgundy Bangs on Front */}
        {faceMap && (
          <mesh position={[0, 0, 0.264]}>
            <planeGeometry args={[0.54, 0.5]} />
            <meshStandardMaterial map={faceMap} roughness={0.72} />
          </mesh>
        )}

        {/* Silver-White Crown Hair Cap */}
        <mesh position={[0, 0.14, -0.02]} castShadow>
          <boxGeometry args={[0.6, 0.28, 0.56]} />
          <meshStandardMaterial color="#ebe4e8" roughness={0.78} />
        </mesh>

        {/* Long Framing Left Hair Strand (Silver-White Upper → Burgundy Lower Ombre) */}
        <group ref={leftHairRef} position={[-0.3, 0.12, 0.04]}>
          <mesh position={[0, -0.22, 0]} castShadow>
            <boxGeometry args={[0.14, 0.44, 0.28]} />
            <meshStandardMaterial color="#ebe4e8" roughness={0.78} />
          </mesh>
          <mesh position={[0, -0.66, 0]} castShadow>
            <boxGeometry args={[0.15, 0.48, 0.26]} />
            <meshStandardMaterial color="#5e1b27" roughness={0.8} />
          </mesh>
          {/* Thin silver highlight streak running down the burgundy hair */}
          <mesh position={[-0.02, -0.64, 0.135]}>
            <boxGeometry args={[0.035, 0.44, 0.02]} />
            <meshStandardMaterial color="#efe8ec" roughness={0.78} />
          </mesh>
        </group>

        {/* Long Framing Right Hair Strand (Silver-White Upper → Burgundy Lower Ombre) */}
        <group ref={rightHairRef} position={[0.3, 0.12, 0.04]}>
          <mesh position={[0, -0.22, 0]} castShadow>
            <boxGeometry args={[0.14, 0.44, 0.28]} />
            <meshStandardMaterial color="#ebe4e8" roughness={0.78} />
          </mesh>
          <mesh position={[0, -0.66, 0]} castShadow>
            <boxGeometry args={[0.15, 0.48, 0.26]} />
            <meshStandardMaterial color="#5e1b27" roughness={0.8} />
          </mesh>
          {/* Thin silver highlight streak */}
          <mesh position={[0.02, -0.64, 0.135]}>
            <boxGeometry args={[0.035, 0.44, 0.02]} />
            <meshStandardMaterial color="#efe8ec" roughness={0.78} />
          </mesh>
        </group>

        {/* Full Back Hair Curtain (Silver-White → Deep Burgundy Ombre) */}
        <group ref={backHairRef} position={[0, 0.1, -0.26]}>
          <mesh position={[0, -0.22, 0]} castShadow>
            <boxGeometry args={[0.62, 0.44, 0.14]} />
            <meshStandardMaterial color="#e6dee3" roughness={0.78} />
          </mesh>
          <mesh position={[0, -0.66, 0]} castShadow>
            <boxGeometry args={[0.64, 0.5, 0.15]} />
            <meshStandardMaterial color="#591824" roughness={0.82} />
          </mesh>
        </group>

        {/* PRIMARY SILHOUETTE TRAIT: Puffed Deep Burgundy Beret with Side Heart Charm */}
        <group position={[0, 0.3, 0]} rotation={[0.06, 0, -0.07]}>
          {/* Dark fitted beret headband */}
          <mesh position={[0, -0.06, 0]} castShadow>
            <cylinderGeometry args={[0.36, 0.35, 0.1, 20]} />
            <meshStandardMaterial color="#3c1018" roughness={0.84} />
          </mesh>
          {/* Puffed plush burgundy beret dome */}
          <mesh position={[0, 0.07, 0]} scale={[1.18, 0.56, 1.14]} castShadow>
            <sphereGeometry args={[0.38, 22, 14]} />
            <meshStandardMaterial color="#5f1d28" roughness={0.82} />
          </mesh>
          {/* Tiny beret stem on crown */}
          <mesh position={[0, 0.28, 0]}>
            <cylinderGeometry args={[0.025, 0.03, 0.06, 8]} />
            <meshStandardMaterial color="#45121b" roughness={0.84} />
          </mesh>
          {/* Side heart/bow charm pinned on the wearer's right (viewer's left) */}
          <group position={[-0.37, 0.01, 0.16]} rotation={[0, -0.45, 0.1]}>
            <mesh>
              <boxGeometry args={[0.11, 0.11, 0.05]} />
              <meshStandardMaterial color="#2b1216" roughness={0.65} />
            </mesh>
            <mesh position={[0, 0, 0.03]}>
              <sphereGeometry args={[0.032, 10, 10]} />
              <meshStandardMaterial color="#e8cfd4" roughness={0.4} metalness={0.35} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  Scenery                                                                   */
/* -------------------------------------------------------------------------- */

/** Bright cheerful Roblox daytime sky dome. */
function Sky() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          top: { value: new THREE.Color("#3c93f5") },
          mid: { value: new THREE.Color("#8ecbff") },
          bottom: { value: new THREE.Color("#e4f3ff") },
        },
        vertexShader: /* glsl */ `
          varying float vY;
          void main() {
            vY = normalize(position).y;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 top; uniform vec3 mid; uniform vec3 bottom;
          varying float vY;
          void main() {
            vec3 c = vY > 0.15 ? mix(mid, top, smoothstep(0.15, 0.75, vY)) : mix(bottom, mid, smoothstep(-0.3, 0.15, vY));
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    [],
  );
  return (
    <mesh material={material} renderOrder={-1}>
      <sphereGeometry args={[120, 32, 16]} />
    </mesh>
  );
}

function Island() {
  const grassMap = useStuddedGrassTexture();
  const spawnMap = useSpawnDecalTexture();

  return (
    <group>
      {/* Studded Roblox plastic grass baseplate */}
      <mesh position={[0, 0, 0]} receiveShadow>
        <cylinderGeometry args={[ISLAND_R, ISLAND_R - 0.35, 0.6, 28]} />
        <meshStandardMaterial
          color={grassMap ? "#ffffff" : "#4eb34a"}
          map={grassMap ?? undefined}
          roughness={0.62}
          metalness={0.04}
        />
      </mesh>
      {/* Blocky soil and cliff underside */}
      <mesh position={[0, -1.1, 0]}>
        <cylinderGeometry args={[ISLAND_R - 0.35, ISLAND_R - 1.5, 1.6, 28]} />
        <meshStandardMaterial color="#8c6242" flatShading roughness={0.9} />
      </mesh>
      <mesh position={[0, -5.4, 0]} rotation={[Math.PI, 0.3, 0]}>
        <coneGeometry args={[ISLAND_R - 1.5, 7, 12, 3]} />
        <meshStandardMaterial color="#6e4b34" flatShading roughness={0.95} />
      </mesh>
      {/* Clean bright stone obby walkway ring linking the landmarks */}
      <mesh position={[0, 0.305, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[6.75, 8.05, 64]} />
        <meshStandardMaterial color="#e5e8ec" roughness={0.7} />
      </mesh>
      {/* Classic Roblox SpawnLocation pad in the center */}
      <mesh position={[0, 0.35, 0]} receiveShadow castShadow>
        <boxGeometry args={[3.1, 0.12, 3.1]} />
        <meshStandardMaterial color="#9aa1a8" roughness={0.55} />
      </mesh>
      {spawnMap && (
        <mesh position={[0, 0.415, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[2.9, 2.9]} />
          <meshStandardMaterial map={spawnMap} roughness={0.5} />
        </mesh>
      )}
      {/* Spokes from SpawnLocation to walkway ring */}
      {LANDMARKS.map((l) => {
        const angle = Math.atan2(l.position[0], l.position[1]);
        return (
          <mesh key={l.id} position={[Math.sin(angle) * 4.5, 0.302, Math.cos(angle) * 4.5]} rotation={[-Math.PI / 2, 0, angle]} receiveShadow>
            <planeGeometry args={[1.05, 4.4]} />
            <meshStandardMaterial color="#e5e8ec" roughness={0.7} />
          </mesh>
        );
      })}
    </group>
  );
}

/** Classic blocky Roblox tree with square trunk and stacked cubic foliage. */
function Tree({ position, scale, tint }: { position: [number, number, number]; scale: number; tint: number }) {
  const leaf = ["#3da344", "#4eb854", "#66c75c"][tint];
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.7, 0]} castShadow>
        <boxGeometry args={[0.38, 1.4, 0.38]} />
        <meshStandardMaterial color="#7b5033" roughness={0.82} />
      </mesh>
      <mesh position={[0, 1.75, 0]} castShadow>
        <boxGeometry args={[1.5, 1.05, 1.5]} />
        <meshStandardMaterial color={leaf} roughness={0.68} />
      </mesh>
      <mesh position={[0, 2.55, 0]} castShadow>
        <boxGeometry args={[1.0, 0.8, 1.0]} />
        <meshStandardMaterial color={leaf} roughness={0.68} />
      </mesh>
    </group>
  );
}

function Lantern({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.7, 0]} castShadow>
        <boxGeometry args={[0.14, 1.4, 0.14]} />
        <meshStandardMaterial color="#3c4046" roughness={0.55} />
      </mesh>
      <mesh position={[0, 1.52, 0]}>
        <boxGeometry args={[0.34, 0.34, 0.34]} />
        <meshStandardMaterial color="#fff1b8" emissive="#ffd166" emissiveIntensity={1.4} />
      </mesh>
    </group>
  );
}

function Clouds({ reducedMotion }: { reducedMotion: boolean }) {
  const group = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (group.current && !reducedMotion) group.current.rotation.y += dt * 0.012;
  });
  const puffs = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2 + (i % 2) * 0.3;
        const r = 20 + (i % 3) * 4;
        return { x: Math.sin(a) * r, z: Math.cos(a) * r, y: 6.5 + (i % 3) * 2.2, s: 1.5 + (i % 3) * 0.45 };
      }),
    [],
  );
  return (
    <group ref={group}>
      {puffs.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]} scale={c.s}>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[2.6, 0.9, 1.4]} />
            <meshStandardMaterial color="#ffffff" roughness={0.9} />
          </mesh>
          <mesh position={[0.5, 0.45, 0]}>
            <boxGeometry args={[1.4, 0.65, 1.1]} />
            <meshStandardMaterial color="#ffffff" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  Landmarks                                                                 */
/* -------------------------------------------------------------------------- */

function LandmarkPedestal({
  landmark,
  found,
  reducedMotion,
}: {
  landmark: Landmark;
  found: boolean;
  reducedMotion: boolean;
}) {
  const icon = useRef<THREE.Group>(null);
  const ring = useRef<THREE.MeshBasicMaterial>(null);
  const beam = useRef<THREE.MeshBasicMaterial>(null);
  const [x, z] = landmark.position;
  // Face the plaza.
  const facing = Math.atan2(-x, -z);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (icon.current && !reducedMotion) {
      icon.current.position.y = 1.75 + Math.sin(t * 1.6 + x) * 0.12;
      icon.current.rotation.y = facing + Math.sin(t * 0.7 + z) * 0.35;
    }
    const pulse = reducedMotion ? 0.5 : 0.5 + Math.sin(t * 2.4 + x) * 0.5;
    if (ring.current) ring.current.opacity = found ? 0.85 : 0.35 + pulse * 0.45;
    if (beam.current) beam.current.opacity = found ? 0 : 0.1 + pulse * 0.08;
  });

  return (
    <group position={[x, 0.3, z]}>
      {/* Glow ring on the ground */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.55, 1.85, 48]} />
        <meshBasicMaterial ref={ring} color={landmark.color} transparent toneMapped={false} />
      </mesh>
      {/* Light beam calling you over until it's discovered */}
      <mesh position={[0, 4, 0]}>
        <cylinderGeometry args={[0.75, 0.95, 8, 20, 1, true]} />
        <meshBasicMaterial
          ref={beam}
          color={landmark.color}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
      {/* Stone pedestal */}
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.95, 1.1, 0.6, 6]} />
        <meshStandardMaterial color="#efe3cf" flatShading roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.63, 0]}>
        <cylinderGeometry args={[0.98, 0.98, 0.06, 6]} />
        <meshStandardMaterial color={landmark.color} emissive={landmark.color} emissiveIntensity={found ? 0.9 : 0.35} flatShading />
      </mesh>
      <pointLight position={[0, 2.2, 0]} color={landmark.color} intensity={found ? 6 : 3} distance={6} decay={2} />

      {/* Floating 3D Roblox-style Game Signboard above each totem so visitors immediately see each totem's game */}
      <TotemGameSign landmark={landmark} reducedMotion={reducedMotion} />

      <group ref={icon} position={[0, 1.75, 0]} rotation={[0, facing, 0]}>
        <LandmarkIcon id={landmark.id} color={landmark.color} reducedMotion={reducedMotion} />
      </group>
    </group>
  );
}

const TOTEM_SIGN_META: Record<
  LandmarkId,
  { badge: string; gameName: string; playable: boolean; iconGlyph: string }
> = {
  tech: { badge: "PLAY NOW", gameName: "TECH MATCH", playable: true, iconGlyph: "♠" },
  design: { badge: "COMING SOON", gameName: "COLOR EYE", playable: false, iconGlyph: "◈" },
  projects: { badge: "COMING SOON", gameName: "GUESS BUILD", playable: false, iconGlyph: "▣" },
  awards: { badge: "COMING SOON", gameName: "TROPHY CLIMB", playable: false, iconGlyph: "★" },
  contact: { badge: "COMING SOON", gameName: "MAIL TOSS", playable: false, iconGlyph: "✉" },
};

/**
 * Generates a crisp Roblox-style floating 3D game signboard texture with a unique
 * game emblem, title, and status pill for each totem on the island.
 */
function useTotemSignTexture(landmark: Landmark): THREE.CanvasTexture | null {
  const texture = useMemo(() => {
    try {
      if (typeof document === "undefined") return null;
      const w = 512;
      const h = 192;
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      const meta = TOTEM_SIGN_META[landmark.id];

      // Crisp blocky Roblox HUD signboard body
      ctx.beginPath();
      ctx.roundRect(8, 8, w - 16, h - 16, 12);
      ctx.fillStyle = "rgba(25, 27, 29, 0.94)";
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = meta.playable ? "#00d687" : landmark.color;
      ctx.stroke();

      // Left square game logo emblem
      const boxX = 28;
      const boxY = 36;
      const boxS = 120;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxS, boxS, 10);
      ctx.fillStyle = landmark.color;
      ctx.fill();

      ctx.fillStyle = "#141619";
      ctx.font = '700 66px Georgia, "Segoe UI Symbol", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(meta.iconGlyph, boxX + boxS / 2, boxY + boxS / 2 + 4);

      // Right side: Game Title + Status Pill
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = "#ffffff";
      ctx.font = '800 38px "Plus Jakarta Sans", "Segoe UI", sans-serif';
      ctx.fillText(meta.gameName, 172, 86);

      // Status pill ("▶ PLAY NOW" in Roblox green or subtle "COMING SOON")
      const pillX = 172;
      const pillY = 106;
      const pillW = meta.playable ? 196 : 210;
      const pillH = 44;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 12);
      ctx.fillStyle = meta.playable ? "#00b06f" : "rgba(255, 255, 255, 0.14)";
      ctx.fill();

      ctx.fillStyle = meta.playable ? "#ffffff" : "rgba(255, 255, 255, 0.78)";
      ctx.font = '700 22px "IBM Plex Sans", "Segoe UI", sans-serif';
      ctx.fillText(meta.playable ? `▶  ${meta.badge}` : meta.badge, pillX + 20, pillY + 30);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      return tex;
    } catch {
      return null;
    }
  }, [landmark]);

  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

/** Floating camera-facing 3D billboard signboard mounted above each totem. */
function TotemGameSign({
  landmark,
  reducedMotion,
}: {
  landmark: Landmark;
  reducedMotion: boolean;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const texture = useTotemSignTexture(landmark);

  useFrame((state) => {
    if (!meshRef.current) return;
    meshRef.current.lookAt(state.camera.position);
    if (!reducedMotion) {
      meshRef.current.position.y = 3.25 + Math.sin(state.clock.elapsedTime * 2 + landmark.position[0]) * 0.08;
    }
  });

  if (!texture) return null;

  return (
    <mesh ref={meshRef} position={[0, 3.25, 0]}>
      <planeGeometry args={[2.35, 0.88]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

function LandmarkIcon({ id, color, reducedMotion }: { id: LandmarkId; color: string; reducedMotion: boolean }) {
  switch (id) {
    case "projects":
      return <EaselIcon />;
    case "tech":
      return <TechIcon reducedMotion={reducedMotion} />;
    case "design":
      return <PaletteIcon />;
    case "awards":
      return <TrophyIcon />;
    case "contact":
      return <MailboxIcon color={color} />;
  }
}

/** A tiny framed painting of the newest project. */
function EaselIcon() {
  const tex = useTexture(projects[0].image.src);
  tex.colorSpace = THREE.SRGBColorSpace;
  return (
    <group>
      <mesh castShadow>
        <boxGeometry args={[1.5, 1, 0.08]} />
        <meshStandardMaterial color="#2a1f18" />
      </mesh>
      <mesh position={[0, 0, 0.045]}>
        <planeGeometry args={[1.36, 0.86]} />
        <meshStandardMaterial color="#efe3cf" />
      </mesh>
      <mesh position={[0, 0, 0.05]}>
        <planeGeometry args={[1.22, 0.74]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
}

function TechIcon({ reducedMotion }: { reducedMotion: boolean }) {
  const spin = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (spin.current && !reducedMotion) spin.current.rotation.y += dt * 1.2;
  });
  const colors = ["#6fb7d8", "#f2a65a", "#8ccf8a", "#e47a8c"];
  return (
    <group>
      <mesh castShadow>
        <octahedronGeometry args={[0.38, 0]} />
        <meshStandardMaterial color="#f5efe6" flatShading emissive="#6fb7d8" emissiveIntensity={0.25} />
      </mesh>
      <group ref={spin}>
        {colors.map((c, i) => {
          const a = (i / colors.length) * Math.PI * 2;
          return (
            <mesh key={c} position={[Math.sin(a) * 0.75, Math.sin(a * 2) * 0.15, Math.cos(a) * 0.75]} rotation={[a, a, 0]} castShadow>
              <boxGeometry args={[0.24, 0.24, 0.24]} />
              <meshStandardMaterial color={c} flatShading />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

function PaletteIcon() {
  const dabs = ["#e47a8c", "#f2a65a", "#6fb7d8", "#8ccf8a", "#e8c35a"];
  return (
    <group rotation={[Math.PI / 2.6, 0, 0]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.62, 0.62, 0.07, 20]} />
        <meshStandardMaterial color="#d9a774" flatShading />
      </mesh>
      {dabs.map((c, i) => {
        const a = (i / dabs.length) * Math.PI * 1.5 - 0.4;
        return (
          <mesh key={c} position={[Math.sin(a) * 0.4, 0.06, Math.cos(a) * 0.4]} scale={[1, 0.45, 1]}>
            <sphereGeometry args={[0.1, 10, 8]} />
            <meshStandardMaterial color={c} roughness={0.4} />
          </mesh>
        );
      })}
      <mesh position={[0.15, 0.12, -0.1]} rotation={[0, 0, Math.PI / 2.4]}>
        <cylinderGeometry args={[0.03, 0.03, 0.9, 8]} />
        <meshStandardMaterial color="#3b2f57" />
      </mesh>
    </group>
  );
}

function TrophyIcon() {
  const gold = <meshStandardMaterial color="#e8c35a" metalness={0.75} roughness={0.28} />;
  return (
    <group position={[0, -0.15, 0]}>
      <mesh position={[0, 0.35, 0]} castShadow>
        <cylinderGeometry args={[0.38, 0.16, 0.55, 16]} />
        {gold}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.38, 0.38, 0]} rotation={[0, 0, s * Math.PI / 2]}>
          <torusGeometry args={[0.13, 0.035, 8, 16, Math.PI]} />
          {gold}
        </mesh>
      ))}
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.25, 8]} />
        {gold}
      </mesh>
      <mesh position={[0, -0.14, 0]} castShadow>
        <boxGeometry args={[0.42, 0.1, 0.3]} />
        <meshStandardMaterial color="#4a3428" />
      </mesh>
    </group>
  );
}

function MailboxIcon({ color }: { color: string }) {
  return (
    <group position={[0, -0.1, 0]}>
      <mesh castShadow>
        <boxGeometry args={[0.8, 0.5, 0.5]} />
        <meshStandardMaterial color="#e86f5c" flatShading />
      </mesh>
      <mesh position={[0, 0.25, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.25, 0.25, 0.8, 12, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color="#e86f5c" flatShading side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0.43, 0.25, 0.12]}>
        <boxGeometry args={[0.04, 0.5, 0.04]} />
        <meshStandardMaterial color="#4a3428" />
      </mesh>
      <mesh position={[0.43, 0.43, 0.22]}>
        <boxGeometry args={[0.04, 0.16, 0.2]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.5} />
      </mesh>
      <mesh position={[0, 0.05, 0.255]}>
        <planeGeometry args={[0.4, 0.06]} />
        <meshBasicMaterial color="#3a1f18" />
      </mesh>
    </group>
  );
}
