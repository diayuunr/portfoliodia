"use client";

import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import * as THREE from "three";
import { BOARD_HALF, BOARD_TILES, TILE_SIZE, type BoardTile } from "@/components/playground/board";
import { LANDMARKS, type Landmark, type LandmarkId } from "@/components/playground/landmarks";
import { GameSpotModel, PlaceModel, hasPlaceModel } from "./JogjaLandmarks";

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
  /** Queued Monopoly tile indices to auto-stroll through after a Dice Roll. */
  autoWalkQueue?: number[];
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
  /** Properties whose mini-games have been won (displays a 3D Monopoly house + star). */
  mastered?: ReadonlySet<LandmarkId>;
  /** Camera point-of-view mode: classic Roblox 3rd-person orbit or 1st-person eyes view. */
  pov?: "third" | "first";
  /** When true (homepage preview), renders transparent studio backdrop with no blue sky dome. */
  preview?: boolean;
  onNear: (id: LandmarkId | null) => void;
  /** Fired when an auto-stroll from a Dice Roll finishes arriving at a board tile. */
  onTileArrive?: (tileIndex: number) => void;
  reducedMotion?: boolean;
}

/* -------------------------------------------------------------------------- */
/*  World constants (Yogyakarta Monopoly City)                                */
/* -------------------------------------------------------------------------- */

// Stop just past the tiles so the miniature landmarks on the board rim stay clear of the player.
const PLAY_HALF = BOARD_HALF - 0.75;
const TRIGGER_R = 2.6;
const PLAYER_R = 0.4;
const WALK = 4.9;
const RUN = 7.8;
const AUTO_WALK = 6.2;
const JUMP_VEL = 9.4;
const GRAVITY = 26;
const GROUND_Y = 0.3;

/** Trees placed neatly inside the 4 lush inner park quadrants around Tugu Jogja. */
const TREES: ReadonlyArray<readonly [number, number, number]> = [
  [-5.7, -5.8, 0.92], [-3.2, -5.9, 0.8],
  [5.7, -5.8, 0.9], [5.9, -3.1, 0.78],
  [5.7, 5.8, 0.92], [3.2, 5.9, 0.82],
  [-5.7, 5.8, 0.9], [-5.9, 3.1, 0.8],
];

/** Classic Yogyakarta street lamps around Tugu roundabout and inner boulevard corners. */
const LANTERNS: ReadonlyArray<readonly [number, number]> = [
  [2.5, 2.5], [-2.5, 2.5], [2.5, -2.5], [-2.5, -2.5],
  [6.9, 6.9], [-6.9, 6.9], [6.9, -6.9], [-6.9, -6.9],
];

/** Inner-quadrant stylized Jogja city blocks (x, z) — keep perimeter Monopoly track 100% unobstructed! */
const CITY_QUADRANTS: ReadonlyArray<readonly [number, number]> = [
  [-4.4, -4.4],
  [4.4, -4.4],
  [4.4, 4.4],
  [-4.4, 4.4],
];

/** Everything the player bumps into, as circles (x, z, radius). */
const OBSTACLES: ReadonlyArray<readonly [number, number, number]> = [
  [0, 0, 1.85], // Tugu Jogja monument base (roundabout road outside r=1.85 is walkable)
  ...CITY_QUADRANTS.map(([x, z]) => [x, z, 1.45] as const),
  ...TREES.map(([x, z, s]) => [x, z, 0.42 * s] as const),
  ...LANTERNS.map(([x, z]) => [x, z, 0.18] as const),
];

/** Distance from the center to the rim miniatures behind side tiles and corner tiles. */
const RIM_SIDE = 12.8;
const RIM_CORNER = 12.75;

const damp = (k: number, dt: number) => 1 - Math.exp(-k * dt);

/* -------------------------------------------------------------------------- */
/*  World                                                                     */
/* -------------------------------------------------------------------------- */

export default function PlaygroundWorld({
  input,
  player,
  started,
  discovered,
  mastered,
  pov = "third",
  preview = false,
  onNear,
  onTileArrive,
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
    let worldDirX = -sinY * iy + cosY * ix;
    let worldDirZ = -cosY * iy - sinY * ix;
    let targetSpeed = run ? RUN : WALK;

    // 1a. Hybrid Monopoly Auto-Walk: manual input cancels auto-walk immediately!
    const queue = input.current.autoWalkQueue;
    if (started && len > 0.05 && queue && queue.length > 0) {
      queue.length = 0;
    } else if (started && queue && queue.length > 0) {
      const targetTile = BOARD_TILES[queue[0]];
      if (targetTile) {
        const dx = targetTile.position[0] - p.x;
        const dz = targetTile.position[1] - p.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= 0.35) {
          const arrivedIndex = queue.shift()!;
          if (queue.length === 0) {
            p.x = targetTile.position[0];
            p.z = targetTile.position[1];
            onTileArrive?.(arrivedIndex);
          }
        } else {
          worldDirX = dx / dist;
          worldDirZ = dz / dist;
          targetSpeed = AUTO_WALK;
        }
      } else {
        queue.shift();
      }
    }

    const activeMove = Math.hypot(worldDirX, worldDirZ) > 0.05;
    const v = vel.current;
    v.x += (worldDirX * targetSpeed - v.x) * damp(activeMove ? 10 : 8, dt);
    v.y += (worldDirZ * targetSpeed - v.y) * damp(activeMove ? 10 : 8, dt);

    // 1b. Vertical jump physics
    if (jumpY.current > 0 || jumpVy.current > 0) {
      jumpY.current += jumpVy.current * dt;
      jumpVy.current -= GRAVITY * dt;
      if (jumpY.current <= 0) {
        jumpY.current = 0;
        jumpVy.current = 0;
      }
    }

    // 2. Move, then resolve collisions against Tugu Jogja, buildings, and square board edges.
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
    p.x = THREE.MathUtils.clamp(p.x, -PLAY_HALF, PLAY_HALF);
    p.z = THREE.MathUtils.clamp(p.z, -PLAY_HALF, PLAY_HALF);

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

      <YogyakartaMonopolyBoard discovered={discovered} mastered={mastered} preview={preview} />
      <TuguJogja preview={preview} />
      {TREES.map(([x, z, s], i) => (
        <Tree key={i} position={[x, 0.3, z]} scale={s} tint={i % 3} />
      ))}
      {LANTERNS.map(([x, z], i) => (
        <Lantern key={i} position={[x, 0.3, z]} />
      ))}
      {!preview && <Clouds reducedMotion={reducedMotion} />}
      {!reducedMotion && (
        <Sparkles count={preview ? 18 : 36} scale={[26, 6, 26]} position={[0, 3.5, 0]} size={2.4} speed={0.26} color="#fff7cc" opacity={0.7} />
      )}

      {LANDMARKS.map((l) => (
        <LandmarkPedestal
          key={l.id}
          landmark={l}
          found={discovered.has(l.id)}
          owned={mastered?.has(l.id) ?? false}
          reducedMotion={reducedMotion}
        />
      ))}

      <group ref={avatar}>
        <RobloxAvatar animState={animState} />
      </group>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  Custom Procedural Textures (Roblox Face & Y2K Baggy Jeans)                */
/* -------------------------------------------------------------------------- */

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

/** Generates a crisp Monopoly-style 3D board tile texture for each Yogyakarta street stop. */
function useMonopolyTileTexture(tile: BoardTile): THREE.CanvasTexture | null {
  const texture = useMemo(() => {
    try {
      if (typeof document === "undefined") return null;
      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      // Warm vintage Monopoly board parchment card surface
      ctx.fillStyle = tile.kind === "corner" ? "#f9f1dc" : "#f4ecdc";
      ctx.fillRect(0, 0, size, size);

      // Crisp dark border frame
      ctx.strokeStyle = "#2b2520";
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, size - 8, size - 8);

      // Colored property band at the top edge (oriented toward Tugu Jogja)
      if (tile.kind === "property") {
        ctx.fillStyle = tile.color;
        ctx.fillRect(8, 8, size - 16, 56);
        ctx.fillStyle = "rgba(0,0,0,0.16)";
        ctx.fillRect(8, 60, size - 16, 4);
      } else if (tile.kind === "chance") {
        ctx.fillStyle = "#fef3c7";
        ctx.fillRect(8, 8, size - 16, size - 16);
        ctx.strokeStyle = "#d97706";
        ctx.lineWidth = 5;
        ctx.strokeRect(14, 14, size - 28, size - 28);
      } else if (tile.kind === "corner") {
        ctx.fillStyle = tile.color;
        ctx.fillRect(8, 8, size - 16, 38);
      } else {
        ctx.fillStyle = tile.color;
        ctx.fillRect(8, 8, size - 16, 28);
      }

      // Big centered '?' watermark on Chance / Kejutan tiles
      if (tile.kind === "chance") {
        ctx.fillStyle = "#d97706";
        ctx.font = '900 106px Georgia, serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("?", size / 2, size / 2 - 14);
      }

      // Street / Landmark Title
      ctx.fillStyle = "#1f1b18";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const lines = tile.shortName.split("\n");
      ctx.font = tile.kind === "corner" ? '800 28px "Plus Jakarta Sans", sans-serif' : '800 25px "Plus Jakarta Sans", sans-serif';
      const baseY = tile.kind === "chance" ? 196 : tile.kind === "property" ? 132 : 124;
      lines.forEach((line, idx) => {
        ctx.fillText(line, size / 2, baseY + idx * 32);
      });

      // Bottom Monopoly Tag Pill
      ctx.fillStyle = tile.kind === "property" ? tile.color : "#3b342e";
      const pillW = 156;
      const pillH = 34;
      ctx.beginPath();
      ctx.roundRect((size - pillW) / 2, size - 52, pillW, pillH, 8);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.font = '700 19px "IBM Plex Sans", monospace';
      ctx.fillText(tile.tag, size / 2, size - 34);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      return tex;
    } catch {
      return null;
    }
  }, [tile]);

  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

/** Single 3D Monopoly tile along the Yogyakarta perimeter track. */
function MonopolyTileMesh({
  tile,
  discovered,
  owned,
}: {
  tile: BoardTile;
  discovered: boolean;
  owned: boolean;
}) {
  const tex = useMonopolyTileTexture(tile);
  const [x, z] = tile.position;

  // Rotate each tile so its colored top band faces inward toward Tugu Jogja
  const rotY =
    tile.side === "south"
      ? 0
      : tile.side === "west"
        ? -Math.PI / 2
        : tile.side === "north"
          ? Math.PI
          : Math.PI / 2;

  return (
    <group position={[x, 0.308, z]} rotation={[0, rotY, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[TILE_SIZE, TILE_SIZE]} />
        <meshStandardMaterial
          map={tex ?? undefined}
          color={tex ? "#ffffff" : "#f4ecdc"}
          roughness={0.72}
        />
      </mesh>

      {/* Subtle golden/emerald highlight frame on discovered properties */}
      {tile.kind === "property" && discovered && (
        <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[TILE_SIZE * 0.44, TILE_SIZE * 0.48, 4]} />
          <meshBasicMaterial color={owned ? "#ffd166" : tile.color} transparent opacity={0.7} />
        </mesh>
      )}

      {/* Classic 3D Monopoly House + Gold Roof placed on the tile once its mini-game is mastered! */}
      {tile.kind === "property" && owned && (
        <group position={[1.55, 0.32, -1.55]}>
          <mesh castShadow>
            <boxGeometry args={[0.72, 0.56, 0.64]} />
            <meshStandardMaterial color="#00b06f" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.46, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[0.62, 0.42, 4]} />
            <meshStandardMaterial color="#ffd166" metalness={0.35} roughness={0.4} />
          </mesh>
        </group>
      )}
    </group>
  );
}

/**
 * Twisted, ridged cone used for the "kerucut ulir" (spiral cone) crown of Tugu Pal Putih.
 * Built from a cylinder whose radius is modulated by `ridges` flutes and twisted along its height.
 */
function makeSpiralConeGeometry(radius: number, height: number, ridges: number, turns: number) {
  const geo = new THREE.CylinderGeometry(0.004, radius, height, ridges * 8, 28, false);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = (v.y + height / 2) / height; // 0 at base -> 1 at tip
    const r = Math.hypot(v.x, v.z);
    if (r < 1e-5) continue;
    const theta = Math.atan2(v.z, v.x);
    const flute = 1 - 0.3 * (0.5 - 0.5 * Math.cos(ridges * theta));
    const twisted = theta + turns * Math.PI * 2 * t;
    pos.setXYZ(i, Math.cos(twisted) * r * flute, v.y, Math.sin(twisted) * r * flute);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Tugu Jogja (Tugu Pal Putih / De Witte Paal) in the center roundabout (0, 0), modelled on the
 * 1889 monument: a stepped square base, a square body bearing an inscription (prasasti) on each
 * of its four sides, a tall truncated pyramid with golden Javanese ornaments on every face, and a
 * golden spiral-cone crown ("kerucut ulir").
 */
function TuguJogja({ preview }: { preview: boolean }) {
  const spiralGeo = useMemo(() => makeSpiralConeGeometry(0.2, 0.95, 6, 1.6), []);
  useEffect(() => () => spiralGeo.dispose(), [spiralGeo]);

  const shadow = !preview;
  const white = "#fbf9f4";
  const stone = "#efe9dc";
  const gold = "#d9a93c";
  const faces = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

  // Truncated pyramid (shaft) dimensions, used to tilt the face ornaments onto the sloped sides.
  const pyrBottom = 0.92; // full width at base
  const pyrTop = 0.38; // full width at top
  const pyrH = 2.3;
  const pyrY0 = 2.32; // base of the pyramid
  const slope = Math.atan((pyrBottom - pyrTop) / 2 / pyrH);
  const halfAt = (y: number) => (pyrBottom - (pyrBottom - pyrTop) * ((y - pyrY0) / pyrH)) / 2;

  return (
    <group position={[0, 0.3, 0]}>
      {/* Circular asphalt roundabout road around Tugu Jogja */}
      <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[2.0, 3.65, 48]} />
        <meshStandardMaterial color="#474d57" roughness={0.86} />
      </mesh>
      {/* Crisp white roundabout road lane ring */}
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.76, 2.86, 48]} />
        <meshStandardMaterial color="#e8eaee" roughness={0.7} />
      </mesh>

      {/* Raised circular stone curb + manicured green planter garden */}
      <mesh position={[0, 0.12, 0]} receiveShadow castShadow={!preview}>
        <cylinderGeometry args={[2.02, 2.1, 0.24, 32]} />
        <meshStandardMaterial color="#e8dec9" roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.25, 0]} receiveShadow>
        <cylinderGeometry args={[1.82, 1.82, 0.06, 32]} />
        <meshStandardMaterial color="#4da84c" roughness={0.8} />
      </mesh>

      {/* Decorative golden-topped Javanese perimeter bollards */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const a = (i / 8) * Math.PI * 2;
        return (
          <group key={i} position={[Math.cos(a) * 1.86, 0.34, Math.sin(a) * 1.86]}>
            <mesh>
              <cylinderGeometry args={[0.07, 0.08, 0.26, 8]} />
              <meshStandardMaterial color="#2a2d34" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.16, 0]}>
              <sphereGeometry args={[0.075, 8, 8]} />
              <meshStandardMaterial color="#e8c35a" metalness={0.5} roughness={0.35} />
            </mesh>
          </group>
        );
      })}

      {/* 1. Kotak berundak: three-step square base */}
      {[
        [1.9, 0.14, 0.35],
        [1.66, 0.14, 0.49],
        [1.44, 0.14, 0.63],
      ].map(([w, h, y], i) => (
        <mesh key={i} position={[0, y, 0]} castShadow={shadow} receiveShadow>
          <boxGeometry args={[w, h, w]} />
          <meshStandardMaterial color={i === 0 ? "#e2dccd" : stone} roughness={0.75} />
        </mesh>
      ))}

      {/* 2. Square body with corner pilasters, plinth and moulded cornice */}
      <mesh position={[0, 0.78, 0]} castShadow={shadow} receiveShadow>
        <boxGeometry args={[1.28, 0.16, 1.28]} />
        <meshStandardMaterial color={stone} roughness={0.68} />
      </mesh>
      <mesh position={[0, 1.48, 0]} castShadow={shadow} receiveShadow>
        <boxGeometry args={[1.12, 1.24, 1.12]} />
        <meshStandardMaterial color={white} roughness={0.6} />
      </mesh>
      {[
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ].map(([sx, sz], i) => (
        <mesh key={i} position={[sx * 0.54, 1.48, sz * 0.54]} castShadow={shadow}>
          <boxGeometry args={[0.16, 1.24, 0.16]} />
          <meshStandardMaterial color={stone} roughness={0.62} />
        </mesh>
      ))}
      <mesh position={[0, 2.13, 0]} castShadow={shadow}>
        <boxGeometry args={[1.3, 0.08, 1.3]} />
        <meshStandardMaterial color={stone} roughness={0.62} />
      </mesh>
      <mesh position={[0, 2.21, 0]}>
        <boxGeometry args={[1.22, 0.06, 1.22]} />
        <meshStandardMaterial color={gold} metalness={0.5} roughness={0.38} />
      </mesh>
      <mesh position={[0, 2.28, 0]} castShadow={shadow}>
        <boxGeometry args={[1.08, 0.08, 1.08]} />
        <meshStandardMaterial color={white} roughness={0.6} />
      </mesh>

      {/* Prasasti: framed inscription tablet on each of the four sides */}
      {faces.map((ry, i) => (
        <group key={i} rotation={[0, ry, 0]}>
          <mesh position={[0, 1.5, 0.565]}>
            <boxGeometry args={[0.66, 0.84, 0.02]} />
            <meshStandardMaterial color={gold} metalness={0.45} roughness={0.4} />
          </mesh>
          <mesh position={[0, 1.5, 0.578]}>
            <boxGeometry args={[0.56, 0.74, 0.02]} />
            <meshStandardMaterial color="#2f3a33" roughness={0.55} />
          </mesh>
          {/* Hint of engraved Javanese script lines */}
          {[0.22, 0.1, -0.02, -0.14, -0.26].map((dy, k) => (
            <mesh key={k} position={[0, 1.5 + dy, 0.59]}>
              <boxGeometry args={[k % 2 ? 0.36 : 0.42, 0.025, 0.005]} />
              <meshStandardMaterial color="#e9c66a" metalness={0.4} roughness={0.45} />
            </mesh>
          ))}
        </group>
      ))}

      {/* 3. Piramid tumpul: tall truncated square pyramid */}
      <mesh position={[0, pyrY0 + pyrH / 2, 0]} rotation={[0, Math.PI / 4, 0]} castShadow={shadow}>
        <cylinderGeometry args={[(pyrTop / 2) * Math.SQRT2, (pyrBottom / 2) * Math.SQRT2, pyrH, 4, 1]} />
        <meshStandardMaterial color={white} roughness={0.55} flatShading />
      </mesh>
      {/* Horizontal moulding bands wrapping the pyramid */}
      {[pyrY0 + 0.06, pyrY0 + 0.95, pyrY0 + 1.75].map((y, i) => {
        const w = halfAt(y) * 2 + 0.06;
        return (
          <mesh key={i} position={[0, y, 0]}>
            <boxGeometry args={[w, 0.05, w]} />
            <meshStandardMaterial color={i === 0 ? stone : gold} metalness={i === 0 ? 0 : 0.5} roughness={0.4} />
          </mesh>
        );
      })}
      {/* Golden ornaments on each face: wajik (diamond), keris blade and leaf motifs */}
      {faces.map((ry, i) => {
        const yW = pyrY0 + 0.5;
        const yK = pyrY0 + 1.35;
        return (
          <group key={i} rotation={[0, ry, 0]}>
            <mesh position={[0, yW, halfAt(yW) + 0.012]} rotation={[-slope, 0, Math.PI / 4]}>
              <boxGeometry args={[0.2, 0.2, 0.025]} />
              <meshStandardMaterial color={gold} metalness={0.55} roughness={0.35} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.19, yW, halfAt(yW) + 0.01]} rotation={[-slope, 0, s * 0.6]} scale={[0.05, 0.12, 0.012]}>
                <sphereGeometry args={[1, 8, 6]} />
                <meshStandardMaterial color={gold} metalness={0.5} roughness={0.38} />
              </mesh>
            ))}
            <mesh position={[0, yK, halfAt(yK) + 0.01]} rotation={[-slope, 0, 0]} scale={[0.05, 0.3, 0.012]}>
              <sphereGeometry args={[1, 8, 8]} />
              <meshStandardMaterial color={gold} metalness={0.55} roughness={0.35} />
            </mesh>
          </group>
        );
      })}

      {/* Neck collar between pyramid and crown */}
      <mesh position={[0, pyrY0 + pyrH + 0.04, 0]} castShadow={shadow}>
        <boxGeometry args={[pyrTop + 0.08, 0.08, pyrTop + 0.08]} />
        <meshStandardMaterial color={stone} roughness={0.6} />
      </mesh>
      <mesh position={[0, pyrY0 + pyrH + 0.13, 0]}>
        <cylinderGeometry args={[0.2, 0.24, 0.1, 16]} />
        <meshStandardMaterial color={gold} metalness={0.6} roughness={0.3} />
      </mesh>

      {/* 4. Kerucut ulir: golden spiral-cone crown */}
      <mesh geometry={spiralGeo} position={[0, pyrY0 + pyrH + 0.18 + 0.475, 0]} castShadow={shadow}>
        <meshStandardMaterial color="#f0c24b" emissive="#c98f1c" emissiveIntensity={0.22} metalness={0.7} roughness={0.25} />
      </mesh>

      {/* Warm golden architectural uplight glowing on Tugu Jogja */}
      <pointLight position={[0, 4.6, 0]} color="#ffe5a3" intensity={5} distance={9} decay={2} />
    </group>
  );
}

/** Stylized miniature Javanese Joglo & colonial shophouse cluster filling each inner city quadrant. */
function JogjaCityQuadrant({
  position,
  variant,
  preview,
}: {
  position: readonly [number, number];
  variant: number;
  preview: boolean;
}) {
  const [x, z] = position;
  const wallColors = ["#f6ead6", "#f2dcc2", "#ece4d4", "#f5e3cc"];
  const awningColors = ["#b83a2d", "#2f7d57", "#d97706", "#3b6ea5"];
  const wall = wallColors[variant % wallColors.length];
  const awning = awningColors[variant % awningColors.length];

  return (
    <group position={[x, 0.3, z]}>
      {/* Lush green inner park lawn */}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[4.4, 4.4]} />
        <meshStandardMaterial color="#58b354" roughness={0.82} />
      </mesh>

      {/* Traditional Javanese Joglo / Pendopo Pavilion */}
      <group position={[-0.45, 0, -0.35]}>
        <mesh position={[0, 0.14, 0]} castShadow={!preview} receiveShadow>
          <boxGeometry args={[2.0, 0.28, 1.8]} />
          <meshStandardMaterial color="#d8cbb5" roughness={0.85} />
        </mesh>
        {/* Warm teak wooden pillars */}
        {[
          [-0.72, -0.62],
          [0.72, -0.62],
          [-0.72, 0.62],
          [0.72, 0.62],
        ].map(([px, pz], idx) => (
          <mesh key={idx} position={[px, 0.66, pz]} castShadow={!preview}>
            <boxGeometry args={[0.14, 0.85, 0.14]} />
            <meshStandardMaterial color="#6e4226" roughness={0.8} />
          </mesh>
        ))}
        {/* Two-tier terracotta Joglo roof */}
        <mesh position={[0, 1.25, 0]} rotation={[0, Math.PI / 4, 0]} castShadow={!preview}>
          <coneGeometry args={[1.62, 0.56, 4]} />
          <meshStandardMaterial color="#b94e32" roughness={0.76} />
        </mesh>
        <mesh position={[0, 1.66, 0]} rotation={[0, Math.PI / 4, 0]} castShadow={!preview}>
          <coneGeometry args={[0.82, 0.52, 4]} />
          <meshStandardMaterial color="#9e3d24" roughness={0.76} />
        </mesh>
      </group>

      {/* Cozy Malioboro-style Colonial Shophouse beside the Joglo */}
      <group position={[0.95, 0, 0.72]}>
        <mesh position={[0, 0.62, 0]} castShadow={!preview} receiveShadow>
          <boxGeometry args={[1.35, 1.24, 1.25]} />
          <meshStandardMaterial color={wall} roughness={0.78} />
        </mesh>
        {/* Terracotta pitched roof */}
        <mesh position={[0, 1.44, 0]} rotation={[0, Math.PI / 4, 0]} castShadow={!preview}>
          <coneGeometry args={[1.08, 0.52, 4]} />
          <meshStandardMaterial color="#c05538" roughness={0.78} />
        </mesh>
        {/* Colorful batik shop awning */}
        <mesh position={[0, 0.68, 0.72]} rotation={[0.35, 0, 0]}>
          <boxGeometry args={[1.1, 0.08, 0.36]} />
          <meshStandardMaterial color={awning} roughness={0.7} />
        </mesh>
        {/* Warm lit window */}
        <mesh position={[0, 0.9, 0.635]}>
          <planeGeometry args={[0.52, 0.28]} />
          <meshStandardMaterial color="#ffe9a8" emissive="#ffd166" emissiveIntensity={0.45} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Full 3D Square Yogyakarta Monopoly Tabletop Board with dark teak trim,
 * 16 perimeter Monopoly tiles, 4 radial boulevards to Tugu Jogja, and 4 inner city blocks.
 */
function YogyakartaMonopolyBoard({
  discovered,
  mastered,
  preview,
}: {
  discovered: ReadonlySet<LandmarkId>;
  mastered?: ReadonlySet<LandmarkId>;
  preview: boolean;
}) {
  return (
    <group>
      {/* Outer beveled Javanese teak wood Monopoly tabletop frame */}
      <mesh position={[0, -0.08, 0]} receiveShadow>
        <boxGeometry args={[27.2, 0.72, 27.2]} />
        <meshStandardMaterial color="#4a2e1d" roughness={0.76} />
      </mesh>
      {/* Subtle floating wood underside pedestal */}
      <mesh position={[0, -0.95, 0]}>
        <boxGeometry args={[24.6, 1.05, 24.6]} />
        <meshStandardMaterial color="#342014" roughness={0.86} />
      </mesh>

      {/* Main warm cream Monopoly board deck */}
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <boxGeometry args={[25.8, 0.56, 25.8]} />
        <meshStandardMaterial color="#d8d1c2" roughness={0.78} />
      </mesh>

      {/* Inner city asphalt courtyard base & 4 radial avenues connecting to Tugu Jogja */}
      <mesh position={[0, 0.304, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[14.4, 14.4]} />
        <meshStandardMaterial color="#555c66" roughness={0.88} />
      </mesh>

      {/* Crisp white dashed centerlines along the 4 radial avenues */}
      {[-5.6, -4.3, 4.3, 5.6].map((offset, idx) => (
        <group key={idx}>
          <mesh position={[0, 0.308, offset]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.14, 0.65]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.65} />
          </mesh>
          <mesh position={[offset, 0.308, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.65, 0.14]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.65} />
          </mesh>
        </group>
      ))}

      {/* 4 Inner Jogja City Quadrants (Joglo pavilions + Malioboro shophouses + parks) */}
      {CITY_QUADRANTS.map((pos, idx) => (
        <JogjaCityQuadrant key={idx} position={pos} variant={idx} preview={preview} />
      ))}

      {/* Miniature Jogja landmarks on the outer rim behind each stop & corner tile */}
      {BOARD_TILES.filter((t) => hasPlaceModel(t.id)).map((tile) => {
        const [tx, tz] = tile.position;
        const corner = Math.abs(tx) > 9 && Math.abs(tz) > 9;
        const px = corner || Math.abs(tx) > 9 ? Math.sign(tx) * (corner ? RIM_CORNER : RIM_SIDE) : tx;
        const pz = corner || Math.abs(tz) > 9 ? Math.sign(tz) * (corner ? RIM_CORNER : RIM_SIDE) : tz;
        return (
          <group key={tile.id} position={[px, 0.3, pz]} rotation={[0, Math.atan2(-px, -pz), 0]}>
            <PlaceModel tileId={tile.id} />
          </group>
        );
      })}

      {/* 16 Printed Yogyakarta Monopoly Perimeter Tiles */}
      {BOARD_TILES.map((tile) => (
        <MonopolyTileMesh
          key={tile.id}
          tile={tile}
          discovered={tile.landmarkId ? discovered.has(tile.landmarkId) : false}
          owned={tile.landmarkId ? (mastered?.has(tile.landmarkId) ?? false) : false}
        />
      ))}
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
  owned,
  reducedMotion,
}: {
  landmark: Landmark;
  found: boolean;
  owned: boolean;
  reducedMotion: boolean;
}) {
  const ring = useRef<THREE.MeshBasicMaterial>(null);
  const beam = useRef<THREE.MeshBasicMaterial>(null);
  const [x, z] = landmark.position;
  // Place floating emblem & signboard slightly toward the inner curb so the Monopoly street stays 100% unobstructed!
  const inwardScale = 0.78;
  const displayX = x * inwardScale;
  const displayZ = z * inwardScale;
  // The miniature faces outward, toward the street tile the player walks on.
  const outward = Math.atan2(x, z);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const pulse = reducedMotion ? 0.5 : 0.5 + Math.sin(t * 2.4 + x) * 0.5;
    if (ring.current) ring.current.opacity = owned ? 0.9 : found ? 0.75 : 0.35 + pulse * 0.45;
    if (beam.current) beam.current.opacity = found ? 0 : 0.09 + pulse * 0.08;
  });

  return (
    <group>
      {/* Subtle pulsing ring right on the walkable Monopoly property tile */}
      <mesh position={[x, 0.32, z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.55, 1.85, 32]} />
        <meshBasicMaterial ref={ring} color={owned ? "#ffd166" : landmark.color} transparent toneMapped={false} />
      </mesh>
      {/* Guiding light beam until discovered */}
      <mesh position={[x, 4.1, z]}>
        <cylinderGeometry args={[0.7, 0.9, 7.6, 20, 1, true]} />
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

      {/* Inner-curb Property Landmark Marker + Floating Game Signboard */}
      <group position={[displayX, 0.3, displayZ]}>
        <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.68, 0.82, 0.5, 6]} />
          <meshStandardMaterial color="#efe3cf" flatShading roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.52, 0]}>
          <cylinderGeometry args={[0.72, 0.72, 0.06, 6]} />
          <meshStandardMaterial
            color={owned ? "#ffd166" : landmark.color}
            emissive={owned ? "#ffd166" : landmark.color}
            emissiveIntensity={found ? 0.85 : 0.35}
            flatShading
          />
        </mesh>
        <pointLight position={[0, 2.2, 0]} color={landmark.color} intensity={found ? 5 : 2.5} distance={6} decay={2} />

        {/* Floating 3D Game Signboard above each Monopoly property */}
        <TotemGameSign landmark={landmark} reducedMotion={reducedMotion} />

        {/* Miniature of the real Jogja place standing on the pedestal */}
        <group position={[0, 0.55, 0]} rotation={[0, outward, 0]}>
          <GameSpotModel id={landmark.id} />
        </group>
      </group>
    </group>
  );
}

const TOTEM_SIGN_META: Record<
  LandmarkId,
  { badge: string; gameName: string; playable: boolean; iconGlyph: string }
> = {
  tech: { badge: "MAIN YUK!", gameName: "CARI PASANGAN", playable: true, iconGlyph: "♠" },
  design: { badge: "MAIN YUK!", gameName: "WARNA BATIK", playable: true, iconGlyph: "◈" },
  projects: { badge: "MAIN YUK!", gameName: "TEBAK KARYA", playable: true, iconGlyph: "▣" },
  awards: { badge: "MAIN YUK!", gameName: "PANJAT PINANG", playable: true, iconGlyph: "★" },
  contact: { badge: "MAIN YUK!", gameName: "KIRIM SURAT", playable: true, iconGlyph: "✉" },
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

