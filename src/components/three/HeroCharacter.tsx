"use client";

import { useCallback, useEffect, useRef } from "react";
import { ContactShadows, RoundedBox } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";

/* -------------------------------------------------------------------------- */
/*  Public types                                                              */
/* -------------------------------------------------------------------------- */

export interface HeroCharacterProps {
  /** Retained for prop compatibility; this avatar is 100% procedural with no .glb required. */
  modelUrl?: string;
  /** Disables idle floating, breathing, and auto-greeting when the user prefers reduced motion. */
  reducedMotion?: boolean;
  /** World-space Y coordinate of the rug/pedestal floor the character stands on. */
  floorY?: number;
}

/* -------------------------------------------------------------------------- */
/*  Palette & matte clay material constants                                   */
/* -------------------------------------------------------------------------- */

const COLORS = {
  skin: "#EBC3A3",
  nose: "#E3B38F",
  blush: "#E68D7E",
  brow: "#362318",
  eye: "#2F1A10",
  pupil: "#160B06",
  smile: "#A95B49",
  glasses: "#261B16",
  hijab: "#1E2024",
  hijabFold: "#24272D",
  jacket: "#23262B",
  jacketPocket: "#2A2E35",
  pipingBlue: "#2563EB",
  button: "#3A3E47",
  patchGray: "#D4D6DC",
  patchInner: "#2C3038",
  trousers: "#1C1E22",
  shoes: "#2A1A14",
} as const;

/** Shared matte clay surface helper (`roughness` 0.75–0.92, `metalness` 0.0–0.1). */
function ClayMaterial({
  color,
  roughness = 0.86,
  metalness = 0.02,
}: {
  color: string;
  roughness?: number;
  metalness?: number;
}) {
  return <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />;
}

/* -------------------------------------------------------------------------- */
/*  Proportions & surface placement helpers                                   */
/* -------------------------------------------------------------------------- */

const TORSO_BOTTOM = -0.52;
const TORSO_HEIGHT = 0.94;
const R_BOTTOM = 0.45;
const R_TOP = 0.355;
const TAPER = (R_BOTTOM - R_TOP) / TORSO_HEIGHT;
const ARM_REST = 0.16;
const WAVE_DURATION = 1.85;
const IDLE_AFTER_MS = 3500;

/** Computes the torso radius at body-space height `y`. */
const torsoRadiusAt = (y: number): number => R_BOTTOM - (y - TORSO_BOTTOM) * TAPER;

/**
 * Computes position and rotation so a surface detail (pocket, button, badge, piping)
 * sits cleanly flush against the rounded tapered jacket front at `(x, y)`.
 */
function onJacket(x: number, y: number, lift = 0.01) {
  const r = torsoRadiusAt(y);
  const angle = Math.asin(THREE.MathUtils.clamp(x / r, -0.92, 0.92));
  return {
    position: [Math.sin(angle) * (r + lift), y, Math.cos(angle) * (r + lift)] as [number, number, number],
    rotation: [-Math.atan(TAPER), angle, 0] as [number, number, number],
  };
}

const HEAD_R = 0.52;
const FACE_Z_OFFSET = 0.14;

/** Computes the Z surface coordinate on the stylized spherical head at `(x, y)`. */
const onFaceZ = (x: number, y: number, lift = 0): number =>
  FACE_Z_OFFSET + Math.sqrt(Math.max(0, HEAD_R * HEAD_R - x * x - y * y)) + lift;

/** Safely updates the browser cursor style on pointer hover. */
function setCursor(value: "pointer" | "auto"): void {
  if (typeof document !== "undefined") {
    document.body.style.cursor = value;
  }
}

/* -------------------------------------------------------------------------- */
/*  Main HeroCharacter Component                                              */
/* -------------------------------------------------------------------------- */

/**
 * Pure procedural matte clay / vinyl-toy 3D character built with Three.js,
 * `@react-three/fiber`, and `@react-three/drei`. Compatible with `next/dynamic` (`ssr: false`).
 *
 * Interactive behaviors (driven via `THREE.MathUtils.lerp` in `useFrame`):
 * - Smooth global cursor tracking on the head (and subtle torso follow)
 * - Subtle idle breathing and floating bob
 * - Natural periodic eye blinking
 * - Friendly right-arm waving on hover or tap/click
 *
 * @param props - Configuration for reduced motion and floor elevation.
 */
export default function HeroCharacter({ reducedMotion = false, floorY = -1.1 }: HeroCharacterProps) {
  const gl = useThree((state) => state.gl);

  const rootRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const eyesRef = useRef<THREE.Group>(null);

  const pointer = useRef({ x: 0, y: 0, lastMove: -Infinity });
  const hovered = useRef(false);
  const elapsed = useRef(0);
  const waveStart = useRef<number | null>(null);
  const blink = useRef({ next: 2.4, until: 0 });

  const triggerWave = useCallback(() => {
    if (waveStart.current !== null) return;
    waveStart.current = elapsed.current;
  }, []);

  // Track mouse movement across the whole window relative to the canvas head height.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const rect = gl.domElement.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height * 0.36;
      pointer.current.x = THREE.MathUtils.clamp((e.clientX - cx) / (window.innerWidth / 2), -1, 1);
      pointer.current.y = THREE.MathUtils.clamp(-(e.clientY - cy) / (window.innerHeight / 2), -1, 1);
      pointer.current.lastMove = performance.now();
    };
    const onLeave = () => {
      pointer.current.lastMove = -Infinity;
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("mouseleave", onLeave);
      setCursor("auto");
    };
  }, [gl]);

  // Brief greeting wave shortly after mount unless reduced motion is requested.
  useEffect(() => {
    if (reducedMotion) return;
    const id = window.setTimeout(triggerWave, 950);
    return () => window.clearTimeout(id);
  }, [reducedMotion, triggerWave]);

  useFrame((state, rawDelta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(rawDelta, 0.1);
    elapsed.current = t;
    const motion = reducedMotion ? 0 : 1;

    // Determine target gaze: follow cursor, or gently glance around when idle.
    const isIdle = performance.now() - pointer.current.lastMove > IDLE_AFTER_MS;
    const lookX = isIdle ? Math.sin(t * 0.38) * 0.32 * motion : pointer.current.x;
    const lookY = isIdle ? Math.sin(t * 0.52 + 0.8) * 0.12 * motion : pointer.current.y;

    // Keep waving smoothly while hovered or during an active click/greeting wave.
    let waveAmount = 0;
    let wavePhase = t;
    if (hovered.current && !reducedMotion) {
      waveAmount = 1;
    } else if (waveStart.current !== null) {
      const wt = t - waveStart.current;
      if (wt >= WAVE_DURATION) {
        waveStart.current = null;
      } else {
        wavePhase = wt;
        waveAmount = Math.min(1, wt / 0.25) * Math.min(1, (WAVE_DURATION - wt) / 0.35);
      }
    }

    const headLerp = Math.min(1, dt * (reducedMotion ? 3 : 6.5));
    const bodyLerp = Math.min(1, dt * 3.5);
    const armLerp = Math.min(1, dt * 9);

    // 1. Head smoothly tracks cursor with a friendly tilt during waving.
    const head = headRef.current;
    if (head) {
      head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, lookX * 0.62, headLerp);
      head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, -lookY * 0.34, headLerp);
      head.rotation.z = THREE.MathUtils.lerp(head.rotation.z, -lookX * 0.07 - waveAmount * 0.1, headLerp);
    }

    // 2. Subtle floating idle bob and soft body turn.
    const root = rootRef.current;
    if (root) {
      root.rotation.y = THREE.MathUtils.lerp(root.rotation.y, lookX * 0.24, bodyLerp);
      root.position.y = Math.sin(t * 1.35) * 0.045 * motion;
    }

    // 3. Subtle breathing scale on the torso.
    const torso = torsoRef.current;
    if (torso) {
      const breath = Math.sin(t * 2.0) * motion;
      torso.scale.set(1 - breath * 0.012, 1 + breath * 0.025, 1 - breath * 0.012);
    }

    // 4. Friendly right-arm wave on hover / tap / greeting.
    const arm = rightArmRef.current;
    if (arm) {
      const targetZ =
        waveAmount > 0.01
          ? THREE.MathUtils.lerp(ARM_REST, 2.45, waveAmount) + Math.sin(wavePhase * 11) * 0.28 * waveAmount
          : ARM_REST;
      arm.rotation.z = THREE.MathUtils.lerp(arm.rotation.z, targetZ, armLerp);
    }

    // 5. Periodic gentle blinking.
    const eyes = eyesRef.current;
    if (eyes) {
      if (t > blink.current.next) {
        blink.current.until = t + 0.12;
        blink.current.next = t + 2.6 + Math.random() * 2.8;
      }
      const targetScaleY = t < blink.current.until ? 0.1 : 1;
      eyes.scale.y = THREE.MathUtils.lerp(eyes.scale.y, targetScaleY, Math.min(1, dt * 22));
    }
  });

  const interactionHandlers = {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      if (e.pointerType !== "touch") setCursor("pointer");
      hovered.current = true;
      triggerWave();
    },
    onPointerOut: () => {
      hovered.current = false;
      setCursor("auto");
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      triggerWave();
    },
  };

  return (
    <group>
      {/* Gentle grounded contact shadow on the circular rug */}
      <ContactShadows
        position={[0, floorY + 0.014, 0]}
        opacity={0.44}
        scale={3.2}
        blur={2.4}
        far={3.0}
        resolution={256}
        color="#1d130d"
        frames={reducedMotion ? 1 : Infinity}
      />

      <group ref={rootRef} {...interactionHandlers}>
        <LegsAndShoes />

        <group ref={torsoRef}>
          <JacketTorso />
          <HijabNeckDrape />
        </group>

        {/* Viewer's left arm */}
        <group position={[-0.46, 0.36, 0]} rotation={[0, 0, -ARM_REST]}>
          <Arm side={-1} />
        </group>

        {/* Viewer's right arm (waves smoothly on hover/click) */}
        <group ref={rightArmRef} position={[0.46, 0.36, 0]} rotation={[0, 0, ARM_REST]}>
          <Arm side={1} />
        </group>

        {/* Slightly oversized stylized head tracking the cursor */}
        <group ref={headRef} position={[0, 1.16, 0]}>
          <HeadAndHijab />
          <FaceFeatures eyesRef={eyesRef} />
          <RoundGlasses />
        </group>
      </group>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  Sub-components (pure procedural high-segment clay meshes)                 */
/* -------------------------------------------------------------------------- */

function LegsAndShoes() {
  return (
    <>
      {[-0.175, 0.175].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          {/* Matte dark trousers */}
          <mesh position={[0, -0.71, 0]}>
            <capsuleGeometry args={[0.132, 0.24, 16, 32]} />
            <ClayMaterial color={COLORS.trousers} roughness={0.9} />
          </mesh>
          {/* Rounded dark-brown clay shoes grounded at floorY = -1.1 */}
          <mesh position={[0, -1.01, 0.048]} scale={[1.04, 0.58, 1.32]}>
            <sphereGeometry args={[0.155, 32, 24]} />
            <ClayMaterial color={COLORS.shoes} roughness={0.78} metalness={0.05} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function JacketTorso() {
  const midY = TORSO_BOTTOM + TORSO_HEIGHT / 2;
  const placketTop = 0.22;
  const placketLen = placketTop - TORSO_BOTTOM - 0.02;
  const placketMidY = TORSO_BOTTOM + 0.02 + placketLen / 2;
  const placketPipe = onJacket(0.032, placketMidY, 0.008);
  const chestBadge = onJacket(-0.21, 0.285, 0.01);

  return (
    <group>
      {/* Matte dark jacket body */}
      <mesh position={[0, midY, 0]}>
        <cylinderGeometry args={[R_TOP, R_BOTTOM, TORSO_HEIGHT, 48]} />
        <ClayMaterial color={COLORS.jacket} roughness={0.88} />
      </mesh>

      {/* Soft rounded jacket hem */}
      <mesh position={[0, TORSO_BOTTOM + 0.012, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[R_BOTTOM - 0.005, 0.024, 16, 48]} />
        <ClayMaterial color={COLORS.jacket} roughness={0.88} />
      </mesh>

      {/* Smooth rounded shoulder cap */}
      <mesh position={[0, 0.37, -0.02]} scale={[1.24, 0.48, 0.88]}>
        <sphereGeometry args={[0.42, 40, 32]} />
        <ClayMaterial color={COLORS.jacket} roughness={0.88} />
      </mesh>

      {/* Crisp royal-blue horizontal piping across upper chest */}
      <mesh position={[0, 0.205, 0]} rotation={[Math.PI / 2, 0, Math.PI / 2 - 1.05]}>
        <torusGeometry args={[torsoRadiusAt(0.205) + 0.006, 0.0095, 16, 48, 2.1]} />
        <ClayMaterial color={COLORS.pipingBlue} roughness={0.78} metalness={0.05} />
      </mesh>

      {/* Crisp royal-blue vertical piping along the center placket */}
      <RoundedBox
        args={[0.019, placketLen, 0.014]}
        radius={0.006}
        smoothness={4}
        position={placketPipe.position}
        rotation={placketPipe.rotation}
      >
        <ClayMaterial color={COLORS.pipingBlue} roughness={0.78} metalness={0.05} />
      </RoundedBox>

      {/* Small light-gray patch detail on upper left chest (viewer's left) */}
      <group position={chestBadge.position} rotation={chestBadge.rotation}>
        <RoundedBox args={[0.13, 0.054, 0.012]} radius={0.008} smoothness={4}>
          <ClayMaterial color={COLORS.patchGray} roughness={0.85} metalness={0} />
        </RoundedBox>
        <RoundedBox args={[0.106, 0.032, 0.014]} radius={0.005} smoothness={4} position={[0, 0, 0.001]}>
          <ClayMaterial color={COLORS.patchInner} roughness={0.88} metalness={0} />
        </RoundedBox>
        <RoundedBox args={[0.072, 0.01, 0.016]} radius={0.003} smoothness={4} position={[0, 0.004, 0.002]}>
          <ClayMaterial color={COLORS.patchGray} roughness={0.85} metalness={0} />
        </RoundedBox>
      </group>

      {/* Tiny matte button dots down the center placket */}
      {[0.13, -0.02, -0.17, -0.32, -0.45].map((y) => {
        const p = onJacket(-0.01, y, 0.01);
        return (
          <mesh key={y} position={p.position} rotation={[p.rotation[0] + Math.PI / 2, p.rotation[1], 0]}>
            <cylinderGeometry args={[0.018, 0.018, 0.012, 32]} />
            <ClayMaterial color={COLORS.button} roughness={0.78} metalness={0.06} />
          </mesh>
        );
      })}

      {/* Two subtle RoundedBox chest pockets with flaps and tiny button dots */}
      {[-0.21, 0.21].map((x) => {
        const body = onJacket(x, -0.015, 0.01);
        const flap = onJacket(x, 0.088, 0.018);
        const btn = onJacket(x, 0.076, 0.029);
        return (
          <group key={x}>
            <RoundedBox
              args={[0.19, 0.2, 0.022]}
              radius={0.016}
              smoothness={4}
              position={body.position}
              rotation={body.rotation}
            >
              <ClayMaterial color={COLORS.jacketPocket} roughness={0.88} />
            </RoundedBox>
            <RoundedBox
              args={[0.202, 0.062, 0.022]}
              radius={0.012}
              smoothness={4}
              position={flap.position}
              rotation={flap.rotation}
            >
              <ClayMaterial color={COLORS.jacketPocket} roughness={0.85} />
            </RoundedBox>
            <mesh position={btn.position} rotation={[btn.rotation[0] + Math.PI / 2, btn.rotation[1], 0]}>
              <cylinderGeometry args={[0.013, 0.013, 0.01, 32]} />
              <ClayMaterial color={COLORS.button} roughness={0.78} metalness={0.06} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/** Soft layered torus and rounded collar drape covering the neck and shoulders naturally. */
function HijabNeckDrape() {
  return (
    <group>
      {/* Shoulder-covering matte charcoal-black cape */}
      <mesh position={[0, 0.54, -0.08]} scale={[0.96, 0.44, 0.88]}>
        <sphereGeometry args={[0.58, 48, 32]} />
        <ClayMaterial color={COLORS.hijab} roughness={0.9} />
      </mesh>
      {/* Soft rounded torus collar wrapping the neck */}
      <mesh position={[0, 0.56, 0.06]} rotation={[0.24, 0, 0]} scale={[1.05, 0.52, 0.92]}>
        <torusGeometry args={[0.35, 0.12, 24, 48]} />
        <ClayMaterial color={COLORS.hijab} roughness={0.9} />
      </mesh>
      {/* Gentle diagonal front drape fold resting over the upper chest */}
      <mesh position={[0.01, 0.41, 0.21]} rotation={[0.18, 0.08, -0.18]} scale={[1.06, 0.72, 0.54]}>
        <sphereGeometry args={[0.35, 40, 32]} />
        <ClayMaterial color={COLORS.hijabFold} roughness={0.9} />
      </mesh>
    </group>
  );
}

/** Smooth rounded jacket sleeve with cuff, light-gray sleeve patch, and spherical clay hand. */
function Arm({ side }: { side: -1 | 1 }) {
  return (
    <>
      {/* Smooth rounded sleeve */}
      <mesh position={[0, -0.23, 0]}>
        <capsuleGeometry args={[0.122, 0.28, 16, 32]} />
        <ClayMaterial color={COLORS.jacket} roughness={0.88} />
      </mesh>
      {/* Rounded cuff */}
      <mesh position={[0, -0.44, 0]}>
        <cylinderGeometry args={[0.134, 0.132, 0.09, 32]} />
        <ClayMaterial color={COLORS.jacketPocket} roughness={0.88} />
      </mesh>
      {/* Small light-gray sleeve patch */}
      <group position={[side * 0.125, -0.15, 0.02]} rotation={[0, side * (Math.PI / 2 - 0.18), 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.052, 0.052, 0.012, 32]} />
          <ClayMaterial color={COLORS.patchGray} roughness={0.85} metalness={0} />
        </mesh>
        <mesh position={[0, 0, 0.006]}>
          <torusGeometry args={[0.032, 0.006, 16, 32]} />
          <ClayMaterial color={COLORS.patchInner} roughness={0.88} metalness={0} />
        </mesh>
      </group>
      {/* Skin-toned spherical hand */}
      <mesh position={[0, -0.58, 0.01]}>
        <sphereGeometry args={[0.114, 32, 24]} />
        <ClayMaterial color={COLORS.skin} roughness={0.8} metalness={0} />
      </mesh>
    </>
  );
}

/** Matte charcoal-black hijab wrapping smoothly around the slightly oversized head. */
function HeadAndHijab() {
  return (
    <>
      {/* Stylized warm matte clay head */}
      <mesh position={[0, 0, FACE_Z_OFFSET]}>
        <sphereGeometry args={[HEAD_R, 48, 36]} />
        <ClayMaterial color={COLORS.skin} roughness={0.8} metalness={0} />
      </mesh>

      {/* Outer layered hijab sphere/cap */}
      <mesh position={[0, 0.07, -0.14]} scale={[1.04, 1.08, 1.02]}>
        <sphereGeometry args={[0.7, 48, 36]} />
        <ClayMaterial color={COLORS.hijab} roughness={0.9} />
      </mesh>

      {/* Smooth rounded hijab rim framing the face */}
      <mesh position={[0, 0.01, 0.24]} rotation={[-0.12, 0, 0]} scale={[1.01, 1.06, 0.94]}>
        <torusGeometry args={[0.495, 0.088, 24, 64]} />
        <ClayMaterial color={COLORS.hijab} roughness={0.9} />
      </mesh>
    </>
  );
}

function FaceFeatures({ eyesRef }: { eyesRef: React.RefObject<THREE.Group | null> }) {
  return (
    <>
      {/* Subtle soft dark eyebrows */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * 0.19, 0.195, onFaceZ(0.19, 0.195, 0.012)]}
          rotation={[0.05, side * 0.34, Math.PI / 2 + side * 0.12]}
        >
          <capsuleGeometry args={[0.022, 0.095, 16, 32]} />
          <ClayMaterial color={COLORS.brow} roughness={0.85} metalness={0} />
        </mesh>
      ))}

      {/* Expressive dark brown eyes with tiny white specular highlight dots (blinks) */}
      <group ref={eyesRef} position={[0, -0.01, 0]}>
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.19, 0, onFaceZ(0.19, -0.01, -0.005)]} rotation={[0, side * 0.3, 0]}>
            <mesh scale={[1, 1.12, 0.45]}>
              <sphereGeometry args={[0.078, 32, 24]} />
              <ClayMaterial color={COLORS.eye} roughness={0.75} metalness={0.02} />
            </mesh>
            <mesh position={[0, -0.003, 0.018]} scale={[0.72, 0.8, 0.4]}>
              <sphereGeometry args={[0.052, 32, 24]} />
              <ClayMaterial color={COLORS.pupil} roughness={0.75} metalness={0} />
            </mesh>
            {/* Tiny white specular highlight dot */}
            <mesh position={[-0.02, 0.026, 0.036]}>
              <sphereGeometry args={[0.018, 16, 16]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          </group>
        ))}
      </group>

      {/* Cute subtle rounded nose */}
      <mesh position={[0, -0.105, onFaceZ(0, -0.105, 0.016)]} scale={[1, 0.88, 0.78]}>
        <sphereGeometry args={[0.048, 32, 24]} />
        <ClayMaterial color={COLORS.nose} roughness={0.82} metalness={0} />
      </mesh>

      {/* Rosy matte blush circles on both cheeks */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * 0.32, -0.125, onFaceZ(0.32, -0.125, 0.006)]}
          rotation={[0, side * 0.68, 0]}
          scale={[1.05, 0.72, 0.18]}
        >
          <sphereGeometry args={[0.082, 32, 24]} />
          <meshStandardMaterial color={COLORS.blush} roughness={0.88} metalness={0} transparent opacity={0.48} depthWrite={false} />
        </mesh>
      ))}

      {/* Small gentle curved smile using partial TorusGeometry */}
      <mesh position={[0, -0.255 + 0.135, onFaceZ(0, -0.255, 0.008)]} rotation={[0.12, 0, -Math.PI / 2 - 0.5]}>
        <torusGeometry args={[0.135, 0.012, 16, 40, 1.0]} />
        <ClayMaterial color={COLORS.smile} roughness={0.82} metalness={0} />
      </mesh>
    </>
  );
}

/** Round dark-brown/black eyeglasses built with thin TorusGeometry rings, bridge, and side temples. */
function RoundGlasses() {
  const z = onFaceZ(0.22, -0.01, 0.068);
  return (
    <group position={[0, -0.01, 0]}>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.225, 0, z]} rotation={[0, side * 0.18, 0]}>
          {/* Thin round eyeglass rim */}
          <mesh>
            <torusGeometry args={[0.168, 0.015, 16, 48]} />
            <ClayMaterial color={COLORS.glasses} roughness={0.75} metalness={0.08} />
          </mesh>
          {/* Side temple tucking neatly into the hijab */}
          <RoundedBox args={[0.016, 0.016, 0.34]} radius={0.005} smoothness={4} position={[side * 0.172, 0.018, -0.17]}>
            <ClayMaterial color={COLORS.glasses} roughness={0.75} metalness={0.08} />
          </RoundedBox>
        </group>
      ))}
      {/* Small curved nose bridge */}
      <mesh position={[0, 0.012, z + 0.012]}>
        <torusGeometry args={[0.056, 0.013, 16, 32, Math.PI]} />
        <ClayMaterial color={COLORS.glasses} roughness={0.75} metalness={0.08} />
      </mesh>
    </group>
  );
}
