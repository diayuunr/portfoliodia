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
  /** Smoothly damped continuous exhibit progress along the corridor (0 .. count - 1). */
  current: number;
  /** Target exhibit index driven by scroll, drag/swipe, W/S/arrows, or clicks. */
  target: number;
  /** Signed walking velocity used for subtle head-bob and artwork sheen. */
  velocity: number;
  /** True while the user is actively dragging. */
  dragging: boolean;
  /** Timestamp (performance.now) of the most recent user gesture. */
  lastInputAt: number;
}

export interface GallerySceneProps {
  projects: readonly Project[];
  scrollRef: React.MutableRefObject<GalleryScrollState>;
  activeIndex: number;
  reducedMotion?: boolean;
  quality?: "low" | "high";
  onActiveChange: (index: number) => void;
  onFocusIndex: (index: number) => void;
  onSelectProject: (project: Project) => void;
}

/* -------------------------------------------------------------------------- */
/*  Corridor architecture & artwork layout constants                          */
/* -------------------------------------------------------------------------- */

const CORRIDOR_HALF_W = 3.6;
const FLOOR_Y = -1.65;
const CEILING_Y = 2.85;
const WALL_H = CEILING_Y - FLOOR_Y;
const WALL_CENTER_Y = (FLOOR_Y + CEILING_Y) / 2;

const ART_W = 3.1;
const ART_H = 1.94;
const PLANE_ASPECT = ART_W / ART_H;
const MAT_PAD = 0.14;
const BEZEL_PAD = 0.065;
const ART_CENTER_Y = 0.26;

const FIRST_EXHIBIT_Z = -4.2;
const BAY_STEP = 5.6;
const SNAP_DELAY_MS = 260;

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
  uniform float uHover;
  uniform float uFocus;
  uniform vec2 uPointer;
  varying vec2 vUv;

  void main() {
    // Object-cover + object-top UV framing so screenshots never stretch or crop headers
    vec2 uv = vUv;
    if (uImgAspect > uPlaneAspect) {
      float scaleX = uPlaneAspect / uImgAspect;
      uv.x = (uv.x - 0.5) * scaleX + 0.5;
    } else {
      float scaleY = uImgAspect / uPlaneAspect;
      uv.y = 1.0 - (1.0 - uv.y) * scaleY;
    }

    // Gentle hover zoom
    float zoom = 1.0 - uHover * 0.035;
    uv = (uv - vec2(0.5, 0.55)) * zoom + vec2(0.5, 0.55);

    vec4 tex = texture2D(uMap, uv);

    // Overhead brass picture-lamp cone + interactive hover gleam
    vec2 lampCenter = mix(vec2(0.5, 0.85), uPointer, uHover * 0.55);
    float spot = smoothstep(1.05, 0.08, distance(vUv, lampCenter));
    vec3 warmLamp = vec3(1.0, 0.91, 0.78);

    float brightness = mix(0.68, 1.0, max(uFocus, uHover * 0.9));
    vec3 color = tex.rgb * brightness;
    color += warmLamp * spot * (0.055 * uFocus + 0.095 * uHover);

    // Soft museum print vignette
    float vig = smoothstep(1.18, 0.36, length(vUv - 0.5));
    color *= mix(0.88, 1.0, vig);

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/* -------------------------------------------------------------------------- */
/*  Procedural matte gallery floor texture                                    */
/* -------------------------------------------------------------------------- */

/**
 * Generates a subtle matte dark architectural timber/stone tile floor texture
 * so forward walking speed along the corridor feels immediately tactile.
 */
function useCorridorFloorTexture(): THREE.CanvasTexture | null {
  const texture = useMemo(() => {
    try {
      if (typeof document === "undefined") return null;
      const size = 512;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      ctx.fillStyle = "#1c1714";
      ctx.fillRect(0, 0, size, size);

      // Subtle dark timber plank tonal bands
      const planks = 8;
      const pw = size / planks;
      for (let i = 0; i < planks; i++) {
        ctx.fillStyle = i % 2 === 0 ? "rgba(255, 232, 205, 0.028)" : "rgba(0, 0, 0, 0.08)";
        ctx.fillRect(i * pw, 0, pw, size);
        ctx.strokeStyle = "rgba(0, 0, 0, 0.38)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(i * pw, 0);
        ctx.lineTo(i * pw, size);
        ctx.stroke();
      }

      // Subtle cross joints
      ctx.strokeStyle = "rgba(0, 0, 0, 0.24)";
      ctx.lineWidth = 2;
      for (let row = 0; row < 4; row++) {
        const y = (row + 0.5) * (size / 4);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(3, 14);
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      return tex;
    } catch (error) {
      console.warn("[GalleryScene] Failed to create corridor floor texture.", error);
      return null;
    }
  }, []);

  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

/* -------------------------------------------------------------------------- */
/*  Main Walkable 3D Corridor Scene                                           */
/* -------------------------------------------------------------------------- */

/**
 * Walkable 3D architectural museum corridor (Lorong Pameran 3D).
 * Visitors walk forward/backward along `-Z` between left and right gallery walls
 * lined with framed projects, brass picture lamps, rhythmic pilasters, ceiling ribs,
 * and a warm glowing arched portal at the far end of the hall.
 */
export default function GalleryScene({
  projects,
  scrollRef,
  activeIndex,
  reducedMotion = false,
  quality = "high",
  onActiveChange,
  onFocusIndex,
  onSelectProject,
}: GallerySceneProps) {
  const count = Math.max(1, projects.length);
  const reportedRef = useRef(activeIndex);
  const pointerNdc = useRef({ x: 0, y: 0 });
  const lookTarget = useRef(new THREE.Vector3(0, ART_CENTER_Y, FIRST_EXHIBIT_Z));
  const travelerLightRef = useRef<THREE.PointLight>(null);

  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const { width, height } = useThree((s) => s.size);

  const startZ = 4.6;
  const endZ = exhibitZ(count - 1) - 6.4;
  const hallLength = startZ - endZ;
  const hallCenterZ = (startZ + endZ) / 2;

  // Global mouse-look parallax so visitors can gently glance around inside the corridor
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

  // First-person corridor walking loop
  useFrame((_state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const s = scrollRef.current;
    const maxIndex = Math.max(0, projects.length - 1);

    s.target = THREE.MathUtils.clamp(s.target, 0, maxIndex);

    // Gentle magnetic snap to the nearest artwork bay after input settles
    if (!s.dragging && performance.now() - s.lastInputAt > SNAP_DELAY_MS) {
      const nearest = Math.round(s.target);
      s.target = THREE.MathUtils.lerp(s.target, nearest, Math.min(1, dt * 5.5));
    }

    const prev = s.current;
    const lerpFactor = reducedMotion ? 1 : Math.min(1, dt * 7.2);
    s.current = THREE.MathUtils.lerp(s.current, s.target, lerpFactor);
    if (Math.abs(s.target - s.current) < 0.0004) s.current = s.target;

    const rawVel = dt > 0 ? (s.current - prev) / dt : 0;
    s.velocity = reducedMotion ? 0 : THREE.MathUtils.lerp(s.velocity, rawVel, Math.min(1, dt * 8));

    const rounded = THREE.MathUtils.clamp(Math.round(s.current), 0, maxIndex);
    if (rounded !== reportedRef.current) {
      reportedRef.current = rounded;
      onActiveChange(rounded);
    }

    // Smoothly weave slightly opposite the active wall and look toward each artwork
    const aspect = width > 0 && height > 0 ? width / height : 1.6;
    const isNarrow = aspect < 0.9;
    const motion = reducedMotion ? 0 : 1;

    // -1 at even indices (Left wall), +1 at odd indices (Right wall)
    const wallWave = -Math.cos(s.current * Math.PI);
    const activeZ = FIRST_EXHIBIT_Z - s.current * BAY_STEP;

    const zStandBack = isNarrow ? 3.55 : 3.0;
    const xWeave = isNarrow ? 1.05 : 0.78;
    const walkBob = Math.sin(s.current * Math.PI * 4) * Math.min(0.055, Math.abs(s.velocity) * 0.035) * motion;

    const desiredCamX = -wallWave * xWeave + pointerNdc.current.x * 0.24 * motion;
    const desiredCamY = 0.24 + walkBob + pointerNdc.current.y * 0.14 * motion;
    const desiredCamZ = activeZ + zStandBack;

    camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredCamX, Math.min(1, dt * 5));
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredCamY, Math.min(1, dt * 6));
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredCamZ, Math.min(1, dt * 7));

    // Gently turn gaze toward the active wall exhibit while keeping the corridor perspective alive
    const desiredLookX = wallWave * (isNarrow ? 2.55 : 2.1) + pointerNdc.current.x * 0.55 * motion;
    const desiredLookY = ART_CENTER_Y + pointerNdc.current.y * 0.25 * motion;
    const desiredLookZ = activeZ - 1.15;

    lookTarget.current.x = THREE.MathUtils.lerp(lookTarget.current.x, desiredLookX, Math.min(1, dt * 5));
    lookTarget.current.y = THREE.MathUtils.lerp(lookTarget.current.y, desiredLookY, Math.min(1, dt * 5));
    lookTarget.current.z = THREE.MathUtils.lerp(lookTarget.current.z, desiredLookZ, Math.min(1, dt * 6));
    camera.lookAt(lookTarget.current);

    // Soft warm lantern light travels with the visitor down the corridor
    if (travelerLightRef.current) {
      travelerLightRef.current.position.set(camera.position.x * 0.4, 2.0, camera.position.z - 2.2);
    }
  });

  return (
    <>
      {/* Warm dark corridor backdrop & atmospheric depth fog */}
      <color attach="background" args={["#14100d"]} />
      <fog attach="fog" args={["#14100d", 9, 32]} />

      {/* Warm museum lighting */}
      <ambientLight intensity={0.48} color="#ffeede" />
      <hemisphereLight args={["#ffdfb8", "#1d1612", 0.5]} />
      <directionalLight position={[0, 4, 6]} intensity={0.65} color="#ffdcb5" />
      <pointLight ref={travelerLightRef} color="#ffba6b" intensity={8} distance={16} decay={2} />

      {/* Architectural hallway shell */}
      <CorridorArchitecture
        count={count}
        hallLength={hallLength}
        hallCenterZ={hallCenterZ}
        endZ={endZ}
      />

      {/* Framed artworks hung alternately along left & right corridor walls */}
      {projects.map((project, index) => (
        <CorridorArtwork
          key={project.slug}
          project={project}
          index={index}
          scrollRef={scrollRef}
          onFocusIndex={onFocusIndex}
          onSelectProject={onSelectProject}
        />
      ))}

      {/* Subtle warm museum dust floating along the corridor */}
      {!reducedMotion && (
        <Sparkles
          count={quality === "low" ? 24 : 56}
          scale={[CORRIDOR_HALF_W * 1.7, WALL_H * 0.85, hallLength * 0.88]}
          position={[0, 0.5, hallCenterZ]}
          size={2.1}
          speed={0.18}
          opacity={0.42}
          color="#ffd79e"
        />
      )}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  Architectural Corridor Shell (Floor, Walls, Pilasters, Ceiling, Portal)   */
/* -------------------------------------------------------------------------- */

function CorridorArchitecture({
  count,
  hallLength,
  hallCenterZ,
  endZ,
}: {
  count: number;
  hallLength: number;
  hallCenterZ: number;
  endZ: number;
}) {
  const floorMap = useCorridorFloorTexture();

  // Rhythmic structural bay ribs placed cleanly between exhibits
  const ribZPositions = useMemo(() => {
    const ribs: number[] = [];
    const firstRib = FIRST_EXHIBIT_Z + BAY_STEP * 0.5;
    for (let i = 0; i <= count + 1; i++) {
      const z = firstRib - i * BAY_STEP;
      if (z > endZ + 0.6) ribs.push(z);
    }
    return ribs;
  }, [count, endZ]);

  return (
    <group>
      {/* Matte dark timber/stone gallery floor */}
      <mesh position={[0, FLOOR_Y, hallCenterZ]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[CORRIDOR_HALF_W * 2, hallLength]} />
        <meshStandardMaterial
          color={floorMap ? "#ffffff" : "#1c1714"}
          map={floorMap ?? undefined}
          roughness={0.86}
          metalness={0.06}
        />
      </mesh>

      {/* Subtle center gallery floor runner carpet */}
      <mesh position={[0, FLOOR_Y + 0.008, hallCenterZ]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.2, hallLength - 1.5]} />
        <meshStandardMaterial color="#241c17" roughness={0.95} metalness={0} />
      </mesh>
      {/* Thin warm brass runner borders */}
      {[-1.12, 1.12].map((x) => (
        <mesh key={x} position={[x, FLOOR_Y + 0.01, hallCenterZ]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.035, hallLength - 1.5]} />
          <meshStandardMaterial color="#9c6f3e" roughness={0.65} metalness={0.2} />
        </mesh>
      ))}

      {/* Dark coffered ceiling */}
      <mesh position={[0, CEILING_Y, hallCenterZ]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[CORRIDOR_HALF_W * 2, hallLength]} />
        <meshStandardMaterial color="#181310" roughness={0.94} metalness={0} />
      </mesh>

      {/* Left & Right gallery walls + baseboards + crown molding */}
      {([-1, 1] as const).map((side) => (
        <group key={side}>
          {/* Main warm plaster wall */}
          <mesh
            position={[side * CORRIDOR_HALF_W, WALL_CENTER_Y, hallCenterZ]}
            rotation={[0, -side * (Math.PI / 2), 0]}
          >
            <planeGeometry args={[hallLength, WALL_H]} />
            <meshStandardMaterial color="#27211d" roughness={0.92} metalness={0.02} />
          </mesh>

          {/* Baseboard molding */}
          <mesh position={[side * (CORRIDOR_HALF_W - 0.05), FLOOR_Y + 0.14, hallCenterZ]}>
            <boxGeometry args={[0.1, 0.28, hallLength]} />
            <meshStandardMaterial color="#181411" roughness={0.88} />
          </mesh>

          {/* Crown molding */}
          <mesh position={[side * (CORRIDOR_HALF_W - 0.06), CEILING_Y - 0.1, hallCenterZ]}>
            <boxGeometry args={[0.12, 0.2, hallLength]} />
            <meshStandardMaterial color="#181411" roughness={0.88} />
          </mesh>

          {/* Ceiling track lighting rail */}
          <mesh position={[side * (CORRIDOR_HALF_W - 1.15), CEILING_Y - 0.12, hallCenterZ]}>
            <boxGeometry args={[0.06, 0.06, hallLength - 1]} />
            <meshStandardMaterial color="#2a2420" roughness={0.65} metalness={0.3} />
          </mesh>
        </group>
      ))}

      {/* Rhythmic architectural wall pilasters & overhead ceiling beams */}
      {ribZPositions.map((z) => (
        <group key={z} position={[0, 0, z]}>
          {([-1, 1] as const).map((side) => (
            <mesh key={side} position={[side * (CORRIDOR_HALF_W - 0.1), WALL_CENTER_Y, 0]}>
              <boxGeometry args={[0.2, WALL_H, 0.26]} />
              <meshStandardMaterial color="#1f1a16" roughness={0.9} />
            </mesh>
          ))}
          {/* Overhead ceiling beam */}
          <mesh position={[0, CEILING_Y - 0.14, 0]}>
            <boxGeometry args={[CORRIDOR_HALF_W * 2, 0.28, 0.26]} />
            <meshStandardMaterial color="#1b1613" roughness={0.92} />
          </mesh>
        </group>
      ))}

      {/* Far-end corridor wall with warm glowing arched studio portal */}
      <group position={[0, 0, endZ]}>
        <mesh position={[0, WALL_CENTER_Y, 0]}>
          <planeGeometry args={[CORRIDOR_HALF_W * 2, WALL_H]} />
          <meshStandardMaterial color="#221c18" roughness={0.92} />
        </mesh>

        {/* Warm glowing inner archway */}
        <mesh position={[0, -0.08, 0.03]}>
          <planeGeometry args={[2.1, 3.1]} />
          <meshStandardMaterial
            color="#ffd39a"
            emissive="#ff9f45"
            emissiveIntensity={1.1}
            roughness={0.4}
          />
        </mesh>
        <mesh position={[0, 1.46, 0.03]}>
          <circleGeometry args={[1.05, 32, 0, Math.PI]} />
          <meshStandardMaterial
            color="#ffd39a"
            emissive="#ff9f45"
            emissiveIntensity={1.1}
            roughness={0.4}
          />
        </mesh>

        {/* Dark architectural arch surround frame */}
        <mesh position={[0, 1.46, 0.08]}>
          <torusGeometry args={[1.12, 0.11, 16, 40, Math.PI]} />
          <meshStandardMaterial color="#1a1512" roughness={0.86} />
        </mesh>
        {[-1.12, 1.12].map((x) => (
          <mesh key={x} position={[x, -0.08, 0.08]}>
            <boxGeometry args={[0.22, 3.12, 0.16]} />
            <meshStandardMaterial color="#1a1512" roughness={0.86} />
          </mesh>
        ))}

        {/* Warm portal spill light */}
        <pointLight position={[0, 0.8, 1.4]} color="#ffb25e" intensity={6} distance={12} decay={2} />
      </group>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  Wall-Hung Framed Artwork + Brass Gallery Picture Lamp                     */
/* -------------------------------------------------------------------------- */

function CorridorArtwork({
  project,
  index,
  scrollRef,
  onFocusIndex,
  onSelectProject,
}: {
  project: Project;
  index: number;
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
      lampGlowRef.current.emissiveIntensity = 0.75 + focus * 0.9 + hoverAmount.current * 0.6;
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (scrollRef.current.dragging) return;
    const dist = Math.abs(index - scrollRef.current.current);
    if (dist > 0.4) {
      onFocusIndex(index);
    } else {
      onSelectProject(project);
    }
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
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
      {/* Subtle wall drop-shadow backdrop behind frame */}
      <mesh position={[0, -0.04, 0.005]}>
        <planeGeometry args={[outerW + 0.16, outerH + 0.16]} />
        <meshBasicMaterial color="#0b0806" transparent opacity={0.48} depthWrite={false} />
      </mesh>

      {/* Matte charcoal museum frame */}
      <RoundedBox args={[outerW, outerH, 0.1]} radius={0.024} smoothness={4} position={[0, 0, 0.05]}>
        <meshStandardMaterial color="#1a1613" roughness={0.82} metalness={0.06} />
      </RoundedBox>

      {/* Warm archival parchment mat */}
      <RoundedBox args={[matW, matH, 0.022]} radius={0.01} smoothness={4} position={[0, 0, 0.104]}>
        <meshStandardMaterial color="#ede4d5" roughness={0.92} metalness={0} />
      </RoundedBox>

      {/* Framed artwork shader plane */}
      <Suspense
        fallback={
          <mesh position={[0, 0, 0.12]}>
            <planeGeometry args={[ART_W, ART_H]} />
            <meshStandardMaterial color="#2a2420" roughness={0.9} />
          </mesh>
        }
      >
        <ArtworkShaderPlane
          imageUrl={project.image.src}
          index={index}
          scrollRef={scrollRef}
          hoverAmount={hoverAmount}
          pointerLocal={pointerLocal}
        />
      </Suspense>

      {/* Brass museum picture lamp mounted cleanly above the frame */}
      <group position={[0, outerH / 2 + 0.24, 0.16]}>
        {/* Mounting stem to wall */}
        <mesh position={[0, 0, -0.09]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 0.18, 12]} />
          <meshStandardMaterial color="#b48349" roughness={0.4} metalness={0.65} />
        </mesh>
        {/* Brass lamp hood bar */}
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.032, 0.032, 0.92, 16]} />
          <meshStandardMaterial color="#c49154" roughness={0.38} metalness={0.65} />
        </mesh>
        {/* Warm glowing bulb diffuser strip */}
        <mesh position={[0, -0.022, 0.008]}>
          <boxGeometry args={[0.82, 0.016, 0.028]} />
          <meshStandardMaterial
            ref={lampGlowRef}
            color="#ffe5b8"
            emissive="#ffb65c"
            emissiveIntensity={1.1}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Small museum wall plaque beside the frame */}
      <RoundedBox
        args={[0.28, 0.16, 0.014]}
        radius={0.006}
        smoothness={3}
        position={[outerW / 2 + 0.28, -outerH / 2 + 0.16, 0.012]}
      >
        <meshStandardMaterial color="#e8decb" roughness={0.9} />
      </RoundedBox>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  Custom GLSL Artwork Plane (Object-Cover Top + Gallery Lamp Spotlight)     */
/* -------------------------------------------------------------------------- */

function ArtworkShaderPlane({
  imageUrl,
  index,
  scrollRef,
  hoverAmount,
  pointerLocal,
}: {
  imageUrl: string;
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
          uHover: { value: 0 },
          uFocus: { value: 0 },
          uPointer: { value: new THREE.Vector2(0.5, 0.65) },
        },
      }),
    [texture, imgAspect],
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
