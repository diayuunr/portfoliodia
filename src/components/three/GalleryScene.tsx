"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { RoundedBox, Sparkles, useTexture } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { Project } from "@/data/portfolio";

/* -------------------------------------------------------------------------- */
/*  Shared walking state & prop contracts                                     */
/* -------------------------------------------------------------------------- */

export interface GalleryScrollState {
  /** Smoothly damped continuous corridor position (0 .. count - 1). */
  current: number;
  /** Target corridor position driven by scroll, W/S/Up/Down, or HUD jumps. */
  target: number;
  /** Signed walking velocity used for subtle walking head-bob. */
  velocity: number;
  /** Smoothly damped horizontal look angle (radians, 0 = straight ahead, + = left, - = right). */
  yaw: number;
  /** Target horizontal look angle driven by drag or A/D/Left/Right keys. */
  targetYaw: number;
  /** Smoothly damped vertical look angle (radians). */
  pitch: number;
  /** Target vertical look angle driven by vertical drag. */
  targetPitch: number;
  /** True while the user is actively dragging to look around. */
  dragging: boolean;
  /** Live held keyboard state for smooth continuous first-person walking & looking. */
  keys: {
    forward: boolean;
    backward: boolean;
    left: boolean;
    right: boolean;
  };
  /** Continuous analog mobile virtual joystick vector (x: -1 left..+1 right, y: +1 forward..-1 back). */
  joystick: {
    x: number;
    y: number;
  };
  /** Timestamp (performance.now) of the most recent walking gesture. */
  lastWalkAt: number;
}

export type GalleryGesture = "forward" | "backward" | "lookLeft" | "lookRight";

export interface GallerySceneProps {
  projects: readonly Project[];
  scrollRef: React.MutableRefObject<GalleryScrollState>;
  activeIndex: number;
  /** False while standing outside the closed grand double doors; true once opened to enter. */
  entered: boolean;
  reducedMotion?: boolean;
  quality?: "low" | "high";
  onEnter: () => void;
  /** Called when the visitor walks through the glowing exit arch at the end of the hall to loop back to the entrance. */
  onExitLoop: () => void;
  /** Fires once per movement type as the visitor tries walking forward/backward and looking left/right. */
  onGestureDone?: (gesture: GalleryGesture) => void;
  /** Notifies HUD when the visitor turns left or right toward the project walls. */
  onSideLookChange?: (lookingAtWall: boolean) => void;
  onActiveChange: (index: number) => void;
  onFocusIndex: (index: number) => void;
  onSelectProject: (project: Project) => void;
}

/* -------------------------------------------------------------------------- */
/*  Corridor architecture & door layout constants                             */
/* -------------------------------------------------------------------------- */

const CORRIDOR_HALF_W = 3.6;
const FLOOR_Y = -1.65;
const CEILING_Y = 2.95;
const WALL_H = CEILING_Y - FLOOR_Y;
const WALL_CENTER_Y = (FLOOR_Y + CEILING_Y) / 2;

const DOOR_Z = 0.6;
const OUTSIDE_CAM_Z = DOOR_Z + 3.9;
const START_Z = 6.4;

const ART_W = 3.1;
const ART_H = 1.94;
const PLANE_ASPECT = ART_W / ART_H;
const MAT_PAD = 0.14;
const BEZEL_PAD = 0.065;
const ART_CENTER_Y = 0.28;

const FIRST_EXHIBIT_Z = -4.2;
const BAY_STEP = 5.6;
/** Extra bays past the last exhibit so the visitor can walk into the end archway to loop back. */
export const EXIT_LOOP_EXTRA = 1.45;
const EXIT_TRIGGER_EXTRA = 1.24;
const MAX_YAW = 1.38;
const MAX_PITCH = 0.32;
const WALK_KEY_SPEED = 0.85;
const LOOK_KEY_SPEED = 1.65;

/** Computes the Z coordinate along the corridor for exhibit `index`. */
const exhibitZ = (index: number): number => FIRST_EXHIBIT_Z - index * BAY_STEP;

/** Alternates exhibits cleanly between Left Wall (-1) and Right Wall (+1). */
const exhibitSide = (index: number): -1 | 1 => (index % 2 === 0 ? -1 : 1);

const ARTWORK_VERTEX_SHADER = /* glsl */ `
  uniform float uHover;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float cx = sin(uv.x * 3.14159265);
    float cy = sin(uv.y * 3.14159265);
    pos.z += cx * cy * uHover * 0.03;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const ARTWORK_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uImgAspect;
  uniform float uPlaneAspect;
  uniform float uContain;
  uniform float uHover;
  uniform float uFocus;
  uniform vec2 uPointer;
  varying vec2 vUv;

  void main() {
    vec2 uv = vUv;
    bool outOfBounds = false;

    if (uContain > 0.5) {
      // Object-contain framing for ultrawide screenshots (e.g. Gardu) so nothing gets sliced off
      if (uImgAspect > uPlaneAspect) {
        float scaleY = uImgAspect / uPlaneAspect;
        uv.y = (uv.y - 0.5) * scaleY + 0.5;
      } else {
        float scaleX = uPlaneAspect / uImgAspect;
        uv.x = (uv.x - 0.5) * scaleX + 0.5;
      }
      float zoom = 1.0 - uHover * 0.025;
      uv = (uv - vec2(0.5)) * zoom + vec2(0.5);
      outOfBounds = uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0;
    } else {
      // Object-cover + object-top UV framing so standard screenshots never stretch or crop headers
      if (uImgAspect > uPlaneAspect) {
        float scaleX = uPlaneAspect / uImgAspect;
        uv.x = (uv.x - 0.5) * scaleX + 0.5;
      } else {
        float scaleY = uImgAspect / uPlaneAspect;
        uv.y = 1.0 - (1.0 - uv.y) * scaleY;
      }
      float zoom = 1.0 - uHover * 0.035;
      uv = (uv - vec2(0.5, 0.55)) * zoom + vec2(0.5, 0.55);
    }

    vec3 baseRgb = outOfBounds ? vec3(0.035, 0.065, 0.052) : texture2D(uMap, clamp(uv, 0.0, 1.0)).rgb;

    // Bright cheerful gallery lighting + warm overhead gleam on hover
    vec2 lampCenter = mix(vec2(0.5, 0.85), uPointer, uHover * 0.55);
    float spot = smoothstep(1.05, 0.08, distance(vUv, lampCenter));
    vec3 warmSun = vec3(1.0, 0.96, 0.88);

    float brightness = mix(0.86, 1.02, max(uFocus, uHover * 0.95));
    vec3 color = baseRgb * brightness;
    color += warmSun * spot * (0.03 * uFocus + 0.08 * uHover);

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/* -------------------------------------------------------------------------- */
/*  Procedural rich velvet red carpet floor texture                           */
/* -------------------------------------------------------------------------- */

/**
 * Generates a cheerful woven crimson-red velvet carpet texture with subtle
 * plush weave variation so walking speed along the red carpet reads clearly.
 */
function useRedCarpetTexture(): THREE.CanvasTexture | null {
  const texture = useMemo(() => {
    try {
      if (typeof document === "undefined") return null;
      const size = 512;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      // Rich warm crimson-red velvet base
      ctx.fillStyle = "#a6242d";
      ctx.fillRect(0, 0, size, size);

      // Subtle plush center highlight gradient
      const grad = ctx.createLinearGradient(0, 0, size, 0);
      grad.addColorStop(0, "rgba(85, 12, 18, 0.25)");
      grad.addColorStop(0.5, "rgba(255, 185, 165, 0.10)");
      grad.addColorStop(1, "rgba(85, 12, 18, 0.25)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Fine subtle woven carpet fibers
      ctx.fillStyle = "rgba(255, 220, 200, 0.045)";
      for (let y = 0; y < size; y += 8) {
        ctx.fillRect(0, y, size, 2);
      }
      ctx.fillStyle = "rgba(70, 10, 16, 0.06)";
      for (let x = 0; x < size; x += 12) {
        ctx.fillRect(x, 0, 2, size);
      }

      // Subtle classic diamond motif down the carpet weave
      ctx.strokeStyle = "rgba(240, 195, 125, 0.08)";
      ctx.lineWidth = 2;
      const step = 64;
      for (let y = 0; y <= size; y += step) {
        for (let x = 0; x <= size; x += step) {
          ctx.beginPath();
          ctx.moveTo(x, y - 18);
          ctx.lineTo(x + 18, y);
          ctx.lineTo(x, y + 18);
          ctx.lineTo(x - 18, y);
          ctx.closePath();
          ctx.stroke();
        }
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(2, 12);
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      return tex;
    } catch (error) {
      console.warn("[GalleryScene] Failed to create red carpet texture.", error);
      return null;
    }
  }, []);

  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

/* -------------------------------------------------------------------------- */
/*  Main Cheerful Sunlit 3D Gallery Corridor + Grand Double Doors             */
/* -------------------------------------------------------------------------- */

/**
 * Cheerful, sunlit walkable 3D museum corridor with warm cream walls, honey-oak trim,
 * full red carpet floor, and an interactive grand double entrance door that swings open
 * as the visitor walks inside.
 */
export default function GalleryScene({
  projects,
  scrollRef,
  activeIndex,
  entered,
  reducedMotion = false,
  quality = "high",
  onEnter,
  onExitLoop,
  onGestureDone,
  onSideLookChange,
  onActiveChange,
  onFocusIndex,
  onSelectProject,
}: GallerySceneProps) {
  const count = Math.max(1, projects.length);
  const reportedRef = useRef(activeIndex);
  const pointerNdc = useRef({ x: 0, y: 0 });
  const entryProgress = useRef(entered ? 1 : 0);
  const loopingRef = useRef(false);
  const doneGesturesRef = useRef<Set<GalleryGesture>>(new Set());
  const sideLookRef = useRef(false);
  const travelerLightRef = useRef<THREE.PointLight>(null);

  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const { width, height } = useThree((s) => s.size);

  const endZ = exhibitZ(count - 1) - 6.4;
  const hallLength = START_Z - endZ;
  const hallCenterZ = (START_Z + endZ) / 2;

  useEffect(() => {
    camera.rotation.order = "YXZ";
  }, [camera]);

  // Subtle natural mouse-peek parallax
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pointerNdc.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerNdc.current.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  useEffect(() => {
    reportedRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    if (!entered) loopingRef.current = false;
  }, [entered]);

  // First-person entry & straight corridor walking loop
  useFrame((_state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const s = scrollRef.current;
    const maxIndex = Math.max(0, projects.length - 1);
    const maxWalk = maxIndex + EXIT_LOOP_EXTRA;
    const motion = reducedMotion ? 0 : 1;

    // 1. Smoothly animate entry transition through the opening double doors
    const targetEntry = entered ? 1 : 0;
    const entrySpeed = reducedMotion ? 1 : Math.min(1, dt * 2.4);
    entryProgress.current = THREE.MathUtils.lerp(entryProgress.current, targetEntry, entrySpeed);
    if (Math.abs(targetEntry - entryProgress.current) < 0.002) entryProgress.current = targetEntry;

    // 2. While inside, allow continuous keyboard & mobile virtual joystick walking & looking
    if (entered && entryProgress.current > 0.65) {
      const walkKeyDir = (s.keys.forward ? 1 : 0) - (s.keys.backward ? 1 : 0);
      const walkInput = THREE.MathUtils.clamp(walkKeyDir + s.joystick.y, -1, 1);
      if (Math.abs(walkInput) > 0.01) {
        s.target += walkInput * WALK_KEY_SPEED * dt;
        s.lastWalkAt = performance.now();
      }

      const lookKeyDir = (s.keys.left ? 1 : 0) - (s.keys.right ? 1 : 0);
      const lookInput = THREE.MathUtils.clamp(lookKeyDir - s.joystick.x, -1, 1);
      if (Math.abs(lookInput) > 0.01) {
        s.targetYaw += lookInput * LOOK_KEY_SPEED * dt;
      }

      const isActivelyWalking = Math.abs(walkInput) > 0.01 || performance.now() - s.lastWalkAt < 180;
      if (isActivelyWalking && !s.dragging && Math.abs(lookInput) < 0.08) {
        s.targetYaw = THREE.MathUtils.lerp(s.targetYaw, 0, Math.min(1, dt * 2.2));
        s.targetPitch = THREE.MathUtils.lerp(s.targetPitch, 0, Math.min(1, dt * 2.2));
      }
    } else if (!entered) {
      // Outside the double doors: hold at entrance bay, allow gentle looking around
      s.target = 0;
      s.current = 0;
    }

    s.target = THREE.MathUtils.clamp(s.target, 0, maxWalk);
    s.targetYaw = THREE.MathUtils.clamp(s.targetYaw, -MAX_YAW, MAX_YAW);
    s.targetPitch = THREE.MathUtils.clamp(s.targetPitch, -MAX_PITCH, MAX_PITCH);

    const prev = s.current;
    const posLerp = reducedMotion ? 1 : Math.min(1, dt * 7.5);
    const lookLerp = reducedMotion ? 1 : Math.min(1, dt * 10);

    s.current = THREE.MathUtils.lerp(s.current, s.target, posLerp);
    if (Math.abs(s.target - s.current) < 0.0004) s.current = s.target;

    s.yaw = THREE.MathUtils.lerp(s.yaw, s.targetYaw, lookLerp);
    s.pitch = THREE.MathUtils.lerp(s.pitch, s.targetPitch, lookLerp);

    // 2b. Seamless end-of-corridor portal loop: stepping through the far archway returns outside the grand doors
    if (entered && !loopingRef.current && s.current >= maxIndex + EXIT_TRIGGER_EXTRA) {
      loopingRef.current = true;
      s.current = 0;
      s.target = 0;
      s.velocity = 0;
      s.yaw = 0;
      s.targetYaw = 0;
      s.pitch = 0;
      s.targetPitch = 0;
      entryProgress.current = 0;
      camera.position.set(0, 0.24, OUTSIDE_CAM_Z);
      camera.rotation.set(0, 0, 0);
      reportedRef.current = 0;
      onExitLoop();
      return;
    }

    const rawVel = dt > 0 ? (s.current - prev) / dt : 0;
    s.velocity = reducedMotion ? 0 : THREE.MathUtils.lerp(s.velocity, rawVel, Math.min(1, dt * 9));

    // Report real-time movement milestones once each for the interactive onboarding checklist
    if (entered && entryProgress.current > 0.7 && onGestureDone) {
      const done = doneGesturesRef.current;
      const mark = (g: GalleryGesture) => {
        if (!done.has(g)) {
          done.add(g);
          onGestureDone(g);
        }
      };
      if (rawVel > 0.14) mark("forward");
      if (rawVel < -0.14) mark("backward");
      if (s.yaw > 0.22) mark("lookLeft");
      if (s.yaw < -0.22) mark("lookRight");
    }

    // Track whether the visitor is currently turned left/right facing the project walls
    if (onSideLookChange) {
      const lookingSide = entered && entryProgress.current > 0.7 && Math.abs(s.yaw) > 0.35;
      if (lookingSide !== sideLookRef.current) {
        sideLookRef.current = lookingSide;
        onSideLookChange(lookingSide);
      }
    }

    if (entered) {
      const rounded = THREE.MathUtils.clamp(Math.round(s.current), 0, maxIndex);
      if (rounded !== reportedRef.current) {
        reportedRef.current = rounded;
        onActiveChange(rounded);
      }
    }

    // 3. Camera Z: outside doors → glides smoothly through doorway → straight corridor walk
    const aspect = width > 0 && height > 0 ? width / height : 1.6;
    const zStandBack = aspect < 0.9 ? 3.35 : 2.85;
    const insideCorridorZ = FIRST_EXHIBIT_Z - s.current * BAY_STEP + zStandBack;
    const desiredCamZ = THREE.MathUtils.lerp(OUTSIDE_CAM_Z, insideCorridorZ, entryProgress.current);

    const entryBob =
      entryProgress.current > 0.02 && entryProgress.current < 0.98
        ? Math.sin(entryProgress.current * Math.PI * 3) * 0.045 * motion
        : 0;
    const walkBob =
      Math.sin(s.current * Math.PI * 4) * Math.min(0.05, Math.abs(s.velocity) * 0.035) * motion + entryBob;

    camera.position.x = THREE.MathUtils.lerp(camera.position.x, 0, Math.min(1, dt * 6));
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, 0.24 + walkBob, Math.min(1, dt * 8));
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredCamZ, Math.min(1, dt * 7));

    // Free first-person yaw/pitch + gentle cursor peek (always level horizon)
    const peekYaw = -pointerNdc.current.x * 0.12 * motion;
    const peekPitch = pointerNdc.current.y * 0.06 * motion;

    camera.rotation.y = THREE.MathUtils.clamp(s.yaw + peekYaw, -MAX_YAW - 0.1, MAX_YAW + 0.1);
    camera.rotation.x = THREE.MathUtils.clamp(s.pitch + peekPitch, -MAX_PITCH - 0.05, MAX_PITCH + 0.05);
    camera.rotation.z = 0;

    if (travelerLightRef.current) {
      travelerLightRef.current.position.set(0, 2.2, camera.position.z - 2.0);
    }
  });

  return (
    <>
      {/* Bright, cheerful sunlit warm cream atmosphere */}
      <color attach="background" args={["#f3e8d9"]} />
      <fog attach="fog" args={["#f2e6d6", 14, 42]} />

      {/* Bright cheerful sunlit daylight museum lighting */}
      <ambientLight intensity={1.05} color="#fff9f0" />
      <hemisphereLight args={["#fffaf2", "#d6b798", 0.95]} />
      <directionalLight position={[2.5, 5.5, 6]} intensity={1.1} color="#fff3df" />
      <directionalLight position={[-3, 4, -4]} intensity={0.65} color="#ffeed6" />
      <pointLight ref={travelerLightRef} color="#ffdfad" intensity={5.5} distance={18} decay={2} />

      {/* Cheerful architectural corridor shell with full red carpet */}
      <CorridorArchitecture
        count={count}
        hallLength={hallLength}
        hallCenterZ={hallCenterZ}
        endZ={endZ}
        onClickEndPortal={() => {
          if (!entered) return;
          scrollRef.current.target = Math.max(0, projects.length - 1) + EXIT_LOOP_EXTRA;
          scrollRef.current.targetYaw = 0;
          scrollRef.current.targetPitch = 0;
          scrollRef.current.lastWalkAt = performance.now();
        }}
      />

      {/* Interactive Grand Double Main Entrance Doors (Pintu Utama Ganda) */}
      <EntranceDoubleDoors entered={entered} reducedMotion={reducedMotion} onEnter={onEnter} />

      {/* Framed artworks hung alternately along left & right sunlit walls, paired with curatorial plaques opposite */}
      {projects.map((project, index) => (
        <group key={project.slug}>
          <CorridorArtwork
            project={project}
            index={index}
            entered={entered}
            scrollRef={scrollRef}
            onFocusIndex={onFocusIndex}
            onSelectProject={onSelectProject}
          />
          <CorridorCuratorialPlaque
            project={project}
            index={index}
            entered={entered}
            scrollRef={scrollRef}
            onFocusIndex={onFocusIndex}
            onSelectProject={onSelectProject}
          />
        </group>
      ))}

      {/* Soft sunlit golden dust motes floating cheerily in the hall */}
      {!reducedMotion && (
        <Sparkles
          count={quality === "low" ? 20 : 48}
          scale={[CORRIDOR_HALF_W * 1.7, WALL_H * 0.85, hallLength * 0.88]}
          position={[0, 0.65, hallCenterZ]}
          size={2.0}
          speed={0.16}
          opacity={0.48}
          color="#ffe09e"
        />
      )}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  Interactive Grand Double Entrance Doors (Pintu Utama Ganda)               */
/* -------------------------------------------------------------------------- */

function EntranceDoubleDoors({
  entered,
  reducedMotion,
  onEnter,
}: {
  entered: boolean;
  reducedMotion: boolean;
  onEnter: () => void;
}) {
  const leftHingeRef = useRef<THREE.Group>(null);
  const rightHingeRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  const openingHalfW = 1.3;
  const leafW = 1.28;
  const doorH = 3.25;
  const doorTopY = FLOOR_Y + doorH;
  const doorMidY = FLOOR_Y + doorH / 2;
  const sideWallW = CORRIDOR_HALF_W - openingHalfW;
  const headerH = CEILING_Y - doorTopY;

  useEffect(() => {
    return () => {
      if (typeof document !== "undefined") document.body.style.cursor = "auto";
    };
  }, []);

  // Swing both grand wooden doors smoothly inward into the sunlit corridor when opened
  useFrame((_state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const openAngle = entered ? 1.78 : hovered ? 0.08 : 0; // slight inviting ajar peek on hover!
    const speed = reducedMotion ? 1 : Math.min(1, dt * 4.2);

    if (leftHingeRef.current) {
      leftHingeRef.current.rotation.y = THREE.MathUtils.lerp(leftHingeRef.current.rotation.y, openAngle, speed);
    }
    if (rightHingeRef.current) {
      rightHingeRef.current.rotation.y = THREE.MathUtils.lerp(rightHingeRef.current.rotation.y, -openAngle, speed);
    }
  });

  const handleDoorClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (!entered) onEnter();
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (entered) return;
    e.stopPropagation();
    setHovered(true);
    if (e.pointerType !== "touch" && typeof document !== "undefined") {
      document.body.style.cursor = "pointer";
    }
  };

  const handlePointerOut = () => {
    setHovered(false);
    if (typeof document !== "undefined") {
      document.body.style.cursor = "auto";
    }
  };

  return (
    <group position={[0, 0, DOOR_Z]}>
      {/* Left & right ivory partition walls flanking the grand doorway */}
      {([-1, 1] as const).map((side) => (
        <group key={side}>
          <mesh position={[side * (openingHalfW + sideWallW / 2), WALL_CENTER_Y, 0]}>
            <boxGeometry args={[sideWallW, WALL_H, 0.28]} />
            <meshStandardMaterial color="#f8f2e8" roughness={0.88} />
          </mesh>
          {/* Decorative cream fluted jamb column framing the doorway */}
          <mesh position={[side * (openingHalfW + 0.1), WALL_CENTER_Y, 0.16]}>
            <boxGeometry args={[0.24, WALL_H, 0.12]} />
            <meshStandardMaterial color="#fffaf2" roughness={0.84} />
          </mesh>
          {/* Warm honey-oak baseboard trim on partition wall */}
          <mesh position={[side * (openingHalfW + sideWallW / 2), FLOOR_Y + 0.14, 0.16]}>
            <boxGeometry args={[sideWallW, 0.28, 0.06]} />
            <meshStandardMaterial color="#c68f5b" roughness={0.78} />
          </mesh>
        </group>
      ))}

      {/* Top entrance wall header with warm sunlit transom window above the double doors */}
      <mesh position={[0, doorTopY + headerH / 2, 0]}>
        <boxGeometry args={[openingHalfW * 2 + 0.1, headerH, 0.28]} />
        <meshStandardMaterial color="#f8f2e8" roughness={0.88} />
      </mesh>
      {/* Glowing sunlit arched transom window above the doors */}
      <mesh position={[0, doorTopY + 0.08, 0.15]}>
        <circleGeometry args={[1.08, 36, 0, Math.PI]} />
        <meshStandardMaterial
          color="#fff7e6"
          emissive="#ffdfa6"
          emissiveIntensity={0.85}
          roughness={0.35}
        />
      </mesh>
      {/* Decorative honey-oak arch molding over the transom */}
      <mesh position={[0, doorTopY + 0.08, 0.17]}>
        <torusGeometry args={[1.12, 0.075, 16, 40, Math.PI]} />
        <meshStandardMaterial color="#c68f5b" roughness={0.74} />
      </mesh>
      {/* Horizontal door lintel bar */}
      <mesh position={[0, doorTopY + 0.04, 0.16]}>
        <boxGeometry args={[openingHalfW * 2 + 0.44, 0.14, 0.16]} />
        <meshStandardMaterial color="#c68f5b" roughness={0.74} />
      </mesh>

      {/* Left Door Leaf (hinged at outer-left x = -openingHalfW) */}
      <group
        ref={leftHingeRef}
        position={[-openingHalfW, doorMidY, 0]}
        onClick={handleDoorClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        <DoorLeaf side={-1} width={leafW} height={doorH} highlighted={hovered && !entered} />
      </group>

      {/* Right Door Leaf (hinged at outer-right x = +openingHalfW) */}
      <group
        ref={rightHingeRef}
        position={[openingHalfW, doorMidY, 0]}
        onClick={handleDoorClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        <DoorLeaf side={1} width={leafW} height={doorH} highlighted={hovered && !entered} />
      </group>
    </group>
  );
}

/** One handcrafted honey-oak & brass panel leaf of the grand double entrance door. */
function DoorLeaf({
  side,
  width,
  height,
  highlighted,
}: {
  side: -1 | 1;
  width: number;
  height: number;
  highlighted: boolean;
}) {
  // Left leaf extends along +X from hinge; right leaf extends along -X from hinge
  const offsetX = -side * (width / 2);
  const handleX = -side * (width - 0.16);

  return (
    <group>
      {/* Main warm honey-oak door slab */}
      <RoundedBox args={[width, height, 0.1]} radius={0.018} smoothness={3} position={[offsetX, 0, 0]}>
        <meshStandardMaterial
          color={highlighted ? "#c78b54" : "#b87d48"}
          roughness={0.76}
          metalness={0.04}
        />
      </RoundedBox>

      {/* Upper warm frosted-glass gallery peek window (both sides) */}
      <RoundedBox args={[width * 0.64, height * 0.36, 0.116]} radius={0.014} smoothness={3} position={[offsetX, 0.56, 0]}>
        <meshStandardMaterial
          color="#fff6e6"
          emissive="#ffe0ab"
          emissiveIntensity={highlighted ? 0.72 : 0.48}
          roughness={0.35}
        />
      </RoundedBox>

      {/* Window muntin crossbars */}
      <mesh position={[offsetX, 0.56, 0]}>
        <boxGeometry args={[0.045, height * 0.36, 0.125]} />
        <meshStandardMaterial color="#9c6434" roughness={0.76} />
      </mesh>
      <mesh position={[offsetX, 0.56, 0]}>
        <boxGeometry args={[width * 0.64, 0.045, 0.125]} />
        <meshStandardMaterial color="#9c6434" roughness={0.76} />
      </mesh>

      {/* Lower decorative recessed wood molding panel */}
      <RoundedBox args={[width * 0.66, height * 0.32, 0.114]} radius={0.012} smoothness={3} position={[offsetX, -0.78, 0]}>
        <meshStandardMaterial color="#9d6637" roughness={0.8} />
      </RoundedBox>
      <RoundedBox args={[width * 0.54, height * 0.24, 0.12]} radius={0.01} smoothness={3} position={[offsetX, -0.78, 0]}>
        <meshStandardMaterial color="#b47945" roughness={0.76} />
      </RoundedBox>

      {/* Tall polished brass pull handles on both front and back faces */}
      {([0.085, -0.085] as const).map((zPos) => (
        <group key={zPos} position={[handleX, -0.05, zPos]}>
          <mesh>
            <cylinderGeometry args={[0.022, 0.022, 0.44, 16]} />
            <meshStandardMaterial color="#e0b25c" roughness={0.3} metalness={0.72} />
          </mesh>
          {[-0.18, 0.18].map((yPos) => (
            <mesh key={yPos} position={[0, yPos, zPos > 0 ? -0.03 : 0.03]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.014, 0.014, 0.06, 12]} />
              <meshStandardMaterial color="#d4a24a" roughness={0.34} metalness={0.7} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  Cheerful Sunlit Corridor Shell (Full Red Carpet, Cream Walls, Skylights)  */
/* -------------------------------------------------------------------------- */

function CorridorArchitecture({
  count,
  hallLength,
  hallCenterZ,
  endZ,
  onClickEndPortal,
}: {
  count: number;
  hallLength: number;
  hallCenterZ: number;
  endZ: number;
  onClickEndPortal: () => void;
}) {
  const carpetMap = useRedCarpetTexture();
  const [portalHover, setPortalHover] = useState(false);

  // Rhythmic ivory pilasters & honey-oak ceiling beams along the corridor
  const ribZPositions = useMemo(() => {
    const ribs: number[] = [];
    const firstRib = FIRST_EXHIBIT_Z + BAY_STEP * 0.5;
    for (let i = 0; i <= count + 1; i++) {
      const z = firstRib - i * BAY_STEP;
      if (z > endZ + 0.6 && z < DOOR_Z - 0.5) ribs.push(z);
    }
    return ribs;
  }, [count, endZ]);

  return (
    <group>
      {/* Full rich crimson red carpet spanning the entire floor */}
      <mesh position={[0, FLOOR_Y, hallCenterZ]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[CORRIDOR_HALF_W * 2, hallLength]} />
        <meshStandardMaterial
          color={carpetMap ? "#ffffff" : "#a6242d"}
          map={carpetMap ?? undefined}
          roughness={0.94}
          metalness={0.0}
        />
      </mesh>

      {/* Classy golden-brass carpet border trim running along both edges */}
      {[-CORRIDOR_HALF_W + 0.36, CORRIDOR_HALF_W - 0.36].map((x) => (
        <mesh key={x} position={[x, FLOOR_Y + 0.008, hallCenterZ]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.075, hallLength]} />
          <meshStandardMaterial color="#d9a857" roughness={0.55} metalness={0.32} />
        </mesh>
      ))}

      {/* Bright airy skylight ceiling */}
      <mesh position={[0, CEILING_Y, hallCenterZ]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[CORRIDOR_HALF_W * 2, hallLength]} />
        <meshStandardMaterial color="#fff9f0" roughness={0.9} />
      </mesh>

      {/* Glowing warm daylight skylight strip down the center of the ceiling */}
      <mesh position={[0, CEILING_Y - 0.015, hallCenterZ]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.5, hallLength - 2]} />
        <meshStandardMaterial
          color="#fffcf5"
          emissive="#ffefd1"
          emissiveIntensity={0.62}
          roughness={0.4}
        />
      </mesh>

      {/* Left & Right sunlit warm cream plaster walls + honey-oak baseboards & ivory crown molding */}
      {([-1, 1] as const).map((side) => (
        <group key={side}>
          {/* Bright sunlit warm cream wall */}
          <mesh
            position={[side * CORRIDOR_HALF_W, WALL_CENTER_Y, hallCenterZ]}
            rotation={[0, -side * (Math.PI / 2), 0]}
          >
            <planeGeometry args={[hallLength, WALL_H]} />
            <meshStandardMaterial color="#f6efe4" roughness={0.9} metalness={0} />
          </mesh>

          {/* Warm honey-oak baseboard */}
          <mesh position={[side * (CORRIDOR_HALF_W - 0.05), FLOOR_Y + 0.15, hallCenterZ]}>
            <boxGeometry args={[0.1, 0.3, hallLength]} />
            <meshStandardMaterial color="#c68f5b" roughness={0.78} />
          </mesh>

          {/* Crisp ivory crown molding */}
          <mesh position={[side * (CORRIDOR_HALF_W - 0.06), CEILING_Y - 0.1, hallCenterZ]}>
            <boxGeometry args={[0.12, 0.2, hallLength]} />
            <meshStandardMaterial color="#fffbf4" roughness={0.85} />
          </mesh>

          {/* Warm brass gallery track rail */}
          <mesh position={[side * (CORRIDOR_HALF_W - 1.15), CEILING_Y - 0.12, hallCenterZ]}>
            <boxGeometry args={[0.055, 0.055, hallLength - 1]} />
            <meshStandardMaterial color="#c9985a" roughness={0.48} metalness={0.45} />
          </mesh>
        </group>
      ))}

      {/* Rhythmic ivory pilasters & warm honey-oak overhead ceiling beams */}
      {ribZPositions.map((z) => (
        <group key={z} position={[0, 0, z]}>
          {([-1, 1] as const).map((side) => (
            <mesh key={side} position={[side * (CORRIDOR_HALF_W - 0.09), WALL_CENTER_Y, 0]}>
              <boxGeometry args={[0.18, WALL_H, 0.26]} />
              <meshStandardMaterial color="#fcf7ef" roughness={0.86} />
            </mesh>
          ))}
          {/* Warm honey-oak ceiling beam */}
          <mesh position={[0, CEILING_Y - 0.13, 0]}>
            <boxGeometry args={[CORRIDOR_HALF_W * 2, 0.26, 0.26]} />
            <meshStandardMaterial color="#be8652" roughness={0.78} />
          </mesh>
        </group>
      ))}

      {/* Back vestibule wall behind starting point so looking back outside doors stays enclosed */}
      <mesh position={[0, WALL_CENTER_Y, START_Z]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[CORRIDOR_HALF_W * 2, WALL_H]} />
        <meshStandardMaterial color="#f5ede1" roughness={0.9} />
      </mesh>

      {/* Far-end corridor wall with cheerful sunlit arched glass portal */}
      <group position={[0, 0, endZ]}>
        <mesh position={[0, WALL_CENTER_Y, 0]}>
          <planeGeometry args={[CORRIDOR_HALF_W * 2, WALL_H]} />
          <meshStandardMaterial color="#f5ede1" roughness={0.9} />
        </mesh>

        {/* Sunlit warm ivory-gold archway (click or walk into it to loop back to the grand entrance!) */}
        <group
          onClick={(e) => {
            e.stopPropagation();
            onClickEndPortal();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setPortalHover(true);
            if (e.pointerType !== "touch" && typeof document !== "undefined") {
              document.body.style.cursor = "pointer";
            }
          }}
          onPointerOut={() => {
            setPortalHover(false);
            if (typeof document !== "undefined") {
              document.body.style.cursor = "auto";
            }
          }}
        >
          <mesh position={[0, -0.05, 0.03]}>
            <planeGeometry args={[2.2, 3.2]} />
            <meshStandardMaterial
              color="#fff9eb"
              emissive="#ffe2aa"
              emissiveIntensity={portalHover ? 1.35 : 0.95}
              roughness={0.35}
            />
          </mesh>
          <mesh position={[0, 1.54, 0.03]}>
            <circleGeometry args={[1.1, 36, 0, Math.PI]} />
            <meshStandardMaterial
              color="#fff9eb"
              emissive="#ffe2aa"
              emissiveIntensity={portalHover ? 1.35 : 0.95}
              roughness={0.35}
            />
          </mesh>
        </group>

        {/* Warm honey-oak arch surround */}
        <mesh position={[0, 1.54, 0.08]}>
          <torusGeometry args={[1.16, 0.1, 16, 40, Math.PI]} />
          <meshStandardMaterial color="#c48d59" roughness={0.76} />
        </mesh>
        {[-1.16, 1.16].map((x) => (
          <mesh key={x} position={[x, -0.05, 0.08]}>
            <boxGeometry args={[0.2, 3.2, 0.16]} />
            <meshStandardMaterial color="#c48d59" roughness={0.76} />
          </mesh>
        ))}

        <pointLight position={[0, 0.9, 1.5]} color="#ffe1ab" intensity={5} distance={14} decay={2} />
      </group>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  Wall-Hung Warm Walnut Framed Artwork + Brass Picture Lamp                 */
/* -------------------------------------------------------------------------- */

function CorridorArtwork({
  project,
  index,
  entered,
  scrollRef,
  onFocusIndex,
  onSelectProject,
}: {
  project: Project;
  index: number;
  entered: boolean;
  scrollRef: React.MutableRefObject<GalleryScrollState>;
  onFocusIndex: (index: number) => void;
  onSelectProject: (project: Project) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const hoverAmount = useRef(0);
  const pointerLocal = useRef(new THREE.Vector2(0.5, 0.65));
  const lampGlowRef = useRef<THREE.MeshStandardMaterial>(null);

  const side = exhibitSide(index);
  const z = exhibitZ(index);
  const wallX = side * (CORRIDOR_HALF_W - 0.07);
  const rotY = -side * (Math.PI / 2);

  const outerW = ART_W + (MAT_PAD + BEZEL_PAD) * 2;
  const outerH = ART_H + (MAT_PAD + BEZEL_PAD) * 2;
  const matW = ART_W + MAT_PAD * 2;
  const matH = ART_H + MAT_PAD * 2;

  useEffect(() => {
    return () => {
      if (typeof document !== "undefined") document.body.style.cursor = "auto";
    };
  }, []);

  useFrame((_state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    hoverAmount.current = THREE.MathUtils.lerp(hoverAmount.current, hovered ? 1 : 0, Math.min(1, dt * 9));

    if (lampGlowRef.current) {
      const dist = Math.abs(index - scrollRef.current.current);
      const focus = THREE.MathUtils.clamp(1 - dist * 0.85, 0, 1);
      lampGlowRef.current.emissiveIntensity = 0.65 + focus * 0.65 + hoverAmount.current * 0.55;
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (!entered || scrollRef.current.dragging) return;
    const dist = Math.abs(index - scrollRef.current.current);
    if (dist > 0.75) {
      scrollRef.current.targetYaw = side === -1 ? 0.92 : -0.92;
      scrollRef.current.targetPitch = 0;
      onFocusIndex(index);
    } else {
      onSelectProject(project);
    }
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (!entered) return;
    e.stopPropagation();
    setHovered(true);
    if (e.pointerType !== "touch" && typeof document !== "undefined") {
      document.body.style.cursor = "pointer";
    }
  };

  const handlePointerOut = () => {
    setHovered(false);
    if (typeof document !== "undefined") {
      document.body.style.cursor = "auto";
    }
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (e.uv) pointerLocal.current.set(e.uv.x, e.uv.y);
  };

  return (
    <group
      position={[wallX, ART_CENTER_Y, z]}
      rotation={[0, rotY, 0]}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onPointerMove={handlePointerMove}
    >
      {/* Soft warm ambient wall shadow behind the frame */}
      <mesh position={[0, -0.04, 0.005]}>
        <planeGeometry args={[outerW + 0.14, outerH + 0.14]} />
        <meshBasicMaterial color="#7d624a" transparent opacity={0.22} depthWrite={false} />
      </mesh>

      {/* Warm walnut wood museum frame */}
      <RoundedBox args={[outerW, outerH, 0.1]} radius={0.024} smoothness={4} position={[0, 0, 0.05]}>
        <meshStandardMaterial color="#5b3d28" roughness={0.72} metalness={0.05} />
      </RoundedBox>

      {/* Crisp bright ivory archival mat */}
      <RoundedBox args={[matW, matH, 0.022]} radius={0.01} smoothness={4} position={[0, 0, 0.104]}>
        <meshStandardMaterial color="#fffdf8" roughness={0.9} metalness={0} />
      </RoundedBox>

      {/* Framed artwork shader plane */}
      <Suspense
        fallback={
          <mesh position={[0, 0, 0.12]}>
            <planeGeometry args={[ART_W, ART_H]} />
            <meshStandardMaterial color="#e8dfd2" roughness={0.9} />
          </mesh>
        }
      >
        <ArtworkShaderPlane
          imageUrl={project.image.src}
          contain={project.image.fit === "contain"}
          index={index}
          scrollRef={scrollRef}
          hoverAmount={hoverAmount}
          pointerLocal={pointerLocal}
        />
      </Suspense>

      {/* Warm brass gallery picture lamp above frame */}
      <group position={[0, outerH / 2 + 0.24, 0.16]}>
        <mesh position={[0, 0, -0.09]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 0.18, 12]} />
          <meshStandardMaterial color="#cf9d56" roughness={0.38} metalness={0.65} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.032, 0.032, 0.92, 16]} />
          <meshStandardMaterial color="#ddb066" roughness={0.34} metalness={0.68} />
        </mesh>
        <mesh position={[0, -0.022, 0.008]}>
          <boxGeometry args={[0.82, 0.016, 0.028]} />
          <meshStandardMaterial
            ref={lampGlowRef}
            color="#fff6df"
            emissive="#ffd48a"
            emissiveIntensity={0.9}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Clean ivory & brass museum wall plaque beside frame */}
      <RoundedBox
        args={[0.28, 0.16, 0.014]}
        radius={0.006}
        smoothness={3}
        position={[outerW / 2 + 0.28, -outerH / 2 + 0.16, 0.012]}
      >
        <meshStandardMaterial color="#fffaf1" roughness={0.86} />
      </RoundedBox>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  Custom GLSL Artwork Plane                                                 */
/* -------------------------------------------------------------------------- */

function ArtworkShaderPlane({
  imageUrl,
  contain = false,
  index,
  scrollRef,
  hoverAmount,
  pointerLocal,
}: {
  imageUrl: string;
  contain?: boolean;
  index: number;
  scrollRef: React.MutableRefObject<GalleryScrollState>;
  hoverAmount: React.MutableRefObject<number>;
  pointerLocal: React.MutableRefObject<THREE.Vector2>;
}) {
  const texture = useTexture(imageUrl);

  const imgAspect = useMemo(() => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    const img = texture.image as { width?: number; height?: number } | undefined;
    if (img?.width && img?.height) return img.width / img.height;
    return PLANE_ASPECT;
  }, [texture]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: ARTWORK_VERTEX_SHADER,
        fragmentShader: ARTWORK_FRAGMENT_SHADER,
        uniforms: {
          uMap: { value: texture },
          uImgAspect: { value: imgAspect },
          uPlaneAspect: { value: PLANE_ASPECT },
          uContain: { value: contain ? 1.0 : 0.0 },
          uHover: { value: 0 },
          uFocus: { value: 0 },
          uPointer: { value: new THREE.Vector2(0.5, 0.65) },
        },
      }),
    [texture, imgAspect, contain],
  );

  useEffect(() => () => material.dispose(), [material]);

  useFrame(() => {
    const focus = THREE.MathUtils.clamp(1 - Math.abs(index - scrollRef.current.current) * 0.85, 0, 1);
    material.uniforms.uHover.value = hoverAmount.current;
    material.uniforms.uFocus.value = focus;
    material.uniforms.uPointer.value.copy(pointerLocal.current);
  });

  return (
    <mesh position={[0, 0, 0.12]} material={material}>
      <planeGeometry args={[ART_W, ART_H, 16, 12]} />
    </mesh>
  );
}

/* -------------------------------------------------------------------------- */
/*  Opposite-Wall 3D Curatorial Exhibition Panel (Overview, Metrics, Insight) */
/* -------------------------------------------------------------------------- */

const PLAQUE_W = 2.86;
const PLAQUE_H = 1.84;

/**
 * Draws wrapped text onto a 2D canvas context with an explicit maximum line count
 * and ellipsis truncation so museum wall text stays crisp and balanced.
 */
function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): number {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  // Ellipsize the final line if there is remaining text that didn't fit.
  const renderedWordCount = lines.join(" ").split(/\s+/).length;
  if (renderedWordCount < words.length && lines.length > 0) {
    let last = lines[lines.length - 1];
    while (last.length > 4 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[lines.length - 1] = `${last}…`;
  }

  lines.forEach((line, idx) => {
    ctx.fillText(line, x, y + idx * lineHeight);
  });

  return y + lines.length * lineHeight;
}

/** Draws a rounded rectangle path on a 2D canvas context. */
function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Generates a high-DPI matte ivory curatorial museum plaque texture showing
 * the project's overview, metrics/highlights, and primary learning takeaway.
 */
function useCuratorialPlaqueTexture(project: Project, index: number): THREE.CanvasTexture | null {
  const texture = useMemo(() => {
    try {
      if (typeof document === "undefined") return null;
      const w = 1280;
      const h = 824;
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      // Warm archival ivory board background
      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      bgGrad.addColorStop(0, "#fffcf5");
      bgGrad.addColorStop(1, "#f6ede0");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Delicate museum brass inner border
      ctx.strokeStyle = "rgba(181, 128, 62, 0.36)";
      ctx.lineWidth = 3;
      ctx.strokeRect(24, 24, w - 48, h - 48);

      const padX = 64;
      const contentW = w - padX * 2;
      const exhibitNum = String(index + 1).padStart(2, "0");

      // Eyebrow: EXHIBIT 01 · CATEGORY · DURATION
      ctx.fillStyle = "#b56522";
      ctx.font = '600 20px "IBM Plex Sans", "Segoe UI", sans-serif';
      ctx.fillText(
        `EXHIBIT ${exhibitNum}   ·   ${project.category.toUpperCase()}   ·   ${project.duration.toUpperCase()}`,
        padX,
        82,
      );

      // Project Title
      ctx.fillStyle = "#1f1914";
      ctx.font = '600 48px Georgia, "Times New Roman", serif';
      ctx.fillText(project.title, padX, 146, contentW);

      // Role line
      ctx.fillStyle = "#6c5b4c";
      ctx.font = '500 22px "Plus Jakarta Sans", "Segoe UI", sans-serif';
      ctx.fillText(`Role: ${project.role}${project.status ? `  ·  ${project.status}` : ""}`, padX, 184, contentW);

      // Subtle divider rule
      ctx.fillStyle = "rgba(181, 128, 62, 0.25)";
      ctx.fillRect(padX, 208, contentW, 2);

      let cursorY = 236;

      // Impact & Highlights stat cards (up to 3)
      const metrics = project.metrics?.slice(0, 3) ?? [];
      if (metrics.length > 0) {
        const gap = 20;
        const cardW = (contentW - gap * (metrics.length - 1)) / metrics.length;
        const cardH = 104;

        metrics.forEach((metric, idx) => {
          const cx = padX + idx * (cardW + gap);
          drawRoundedRect(ctx, cx, cursorY, cardW, cardH, 14);
          ctx.fillStyle = "#f4e6cf";
          ctx.fill();
          ctx.strokeStyle = "rgba(196, 134, 62, 0.35)";
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = "#a85616";
          ctx.font = '700 32px Georgia, "Times New Roman", serif';
          ctx.fillText(metric.value, cx + 22, cursorY + 48, cardW - 44);

          ctx.fillStyle = "#4d3f34";
          ctx.font = '500 18px "Plus Jakarta Sans", "Segoe UI", sans-serif';
          ctx.fillText(metric.label, cx + 22, cursorY + 80, cardW - 44);
        });

        cursorY += cardH + 34;
      }

      // Overview heading & paragraph
      ctx.fillStyle = "#9b5c25";
      ctx.font = '700 17px "IBM Plex Sans", "Segoe UI", sans-serif';
      ctx.fillText("OVERVIEW", padX, cursorY);
      cursorY += 32;

      ctx.fillStyle = "#2f2720";
      ctx.font = '400 23px "Plus Jakarta Sans", "Segoe UI", sans-serif';
      cursorY = drawWrappedText(ctx, project.description, padX, cursorY, contentW, 34, 3);
      cursorY += 24;

      // Primary "What I Learned" callout block
      const primaryLearning = project.learnings?.[0] ?? project.features?.[0];
      if (primaryLearning) {
        const boxH = 118;
        drawRoundedRect(ctx, padX, cursorY, contentW, boxH, 12);
        ctx.fillStyle = "rgba(240, 169, 75, 0.12)";
        ctx.fill();

        // Warm amber left accent bar
        drawRoundedRect(ctx, padX, cursorY, 7, boxH, 4);
        ctx.fillStyle = "#d9822b";
        ctx.fill();

        ctx.fillStyle = "#9b5c25";
        ctx.font = '700 16px "IBM Plex Sans", "Segoe UI", sans-serif';
        ctx.fillText("KEY TAKEAWAY", padX + 26, cursorY + 32);

        ctx.fillStyle = "#2b231d";
        ctx.font = '400 21px "Plus Jakarta Sans", "Segoe UI", sans-serif';
        drawWrappedText(ctx, primaryLearning, padX + 26, cursorY + 64, contentW - 48, 30, 2);
      }

      // Footer strip: tech tags + interactive hint
      ctx.fillStyle = "rgba(181, 128, 62, 0.22)";
      ctx.fillRect(padX, h - 94, contentW, 2);

      const techText = project.tech.slice(0, 5).join("  ·  ");
      ctx.fillStyle = "#6c5b4c";
      ctx.font = '500 18px "IBM Plex Sans", "Segoe UI", sans-serif';
      ctx.fillText(techText, padX, h - 54, contentW - 340);

      ctx.fillStyle = "#a85616";
      ctx.font = '600 18px "Plus Jakarta Sans", "Segoe UI", sans-serif';
      const hint = "Click panel for full notes →";
      const hintW = ctx.measureText(hint).width;
      ctx.fillText(hint, w - padX - hintW, h - 54);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      return tex;
    } catch (error) {
      console.warn("[GalleryScene] Failed to create curatorial plaque texture.", error);
      return null;
    }
  }, [project, index]);

  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

/**
 * Framed 3D curatorial exhibition board hung on the opposite sunlit wall facing
 * each project artwork. Displays overview, metrics, and key takeaway, and opens
 * the full `ProjectDrawer` when clicked.
 */
function CorridorCuratorialPlaque({
  project,
  index,
  entered,
  scrollRef,
  onFocusIndex,
  onSelectProject,
}: {
  project: Project;
  index: number;
  entered: boolean;
  scrollRef: React.MutableRefObject<GalleryScrollState>;
  onFocusIndex: (index: number) => void;
  onSelectProject: (project: Project) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const texture = useCuratorialPlaqueTexture(project, index);

  // Sit directly across the corridor from the corresponding project artwork
  const oppositeSide: -1 | 1 = exhibitSide(index) === -1 ? 1 : -1;
  const z = exhibitZ(index);
  const wallX = oppositeSide * (CORRIDOR_HALF_W - 0.055);
  const rotY = -oppositeSide * (Math.PI / 2);

  const frameW = PLAQUE_W + 0.14;
  const frameH = PLAQUE_H + 0.14;

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (!entered || scrollRef.current.dragging) return;
    const dist = Math.abs(index - scrollRef.current.current);
    if (dist > 0.75) {
      scrollRef.current.targetYaw = oppositeSide === -1 ? 0.92 : -0.92;
      scrollRef.current.targetPitch = 0;
      onFocusIndex(index);
    } else {
      onSelectProject(project);
    }
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (!entered) return;
    e.stopPropagation();
    setHovered(true);
    if (e.pointerType !== "touch" && typeof document !== "undefined") {
      document.body.style.cursor = "pointer";
    }
  };

  const handlePointerOut = () => {
    setHovered(false);
    if (typeof document !== "undefined") {
      document.body.style.cursor = "auto";
    }
  };

  return (
    <group
      position={[wallX, ART_CENTER_Y, z]}
      rotation={[0, rotY, 0]}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {/* Subtle wall drop shadow */}
      <mesh position={[0, -0.03, 0.004]}>
        <planeGeometry args={[frameW + 0.1, frameH + 0.1]} />
        <meshBasicMaterial color="#7d624a" transparent opacity={0.16} depthWrite={false} />
      </mesh>

      {/* Slim warm brass & oak museum curatorial surround */}
      <RoundedBox args={[frameW, frameH, 0.052]} radius={0.018} smoothness={4} position={[0, 0, 0.026]}>
        <meshStandardMaterial
          color={hovered ? "#d9a252" : "#b8874c"}
          roughness={0.48}
          metalness={0.38}
        />
      </RoundedBox>

      {/* High-DPI matte archival curatorial board */}
      <mesh position={[0, 0, 0.056]}>
        <planeGeometry args={[PLAQUE_W, PLAQUE_H]} />
        <meshStandardMaterial
          color="#ffffff"
          map={texture ?? undefined}
          roughness={0.86}
          metalness={0}
          emissive="#fff3dc"
          emissiveIntensity={hovered ? 0.12 : 0.04}
        />
      </mesh>
    </group>
  );
}
