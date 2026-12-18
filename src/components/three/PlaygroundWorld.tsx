"use client";

import { useMemo, useRef, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Sparkles, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { projects } from "@/data/portfolio";
import { LANDMARKS, type Landmark, type LandmarkId } from "@/components/playground/landmarks";
import HeroCharacter from "./HeroCharacter";

/* -------------------------------------------------------------------------- */
/*  Shared state with the DOM layer                                           */
/* -------------------------------------------------------------------------- */

/** Written by the keyboard / joystick, read every frame. */
export interface PlayInput {
  keys: Set<string>;
  /** Virtual joystick, -1..1 (y = forward). */
  joy: { x: number; y: number };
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
const WALK = 4.2;
const RUN = 7;
const CHAR_SCALE = 0.55;
/** HeroCharacter's shoes sit at y = -1.1 in its own space. */
const CHAR_LIFT = 1.1 * CHAR_SCALE;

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
  onNear,
  reducedMotion = false,
}: PlaygroundWorldProps) {
  const avatar = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const vel = useRef(new THREE.Vector2());
  const walkPhase = useRef(0);
  const nearRef = useRef<LandmarkId | null>(null);
  const lookAt = useRef(new THREE.Vector3(0, 0, 0));
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const p = player.current;

    // 1. Input → velocity (camera looks down -z, so "up" walks toward -z).
    let ix = 0;
    let iy = 0;
    let run = false;
    if (started) {
      const k = input.current.keys;
      ix = (k.has("right") ? 1 : 0) - (k.has("left") ? 1 : 0) + input.current.joy.x;
      iy = (k.has("up") ? 1 : 0) - (k.has("down") ? 1 : 0) + input.current.joy.y;
      run = k.has("run") || Math.hypot(input.current.joy.x, input.current.joy.y) > 0.92;
    }
    const len = Math.hypot(ix, iy);
    if (len > 1) {
      ix /= len;
      iy /= len;
    }
    const speed = run ? RUN : WALK;
    const v = vel.current;
    v.x += (ix * speed - v.x) * damp(len > 0.05 ? 9 : 7, dt);
    v.y += (-iy * speed - v.y) * damp(len > 0.05 ? 9 : 7, dt);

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

    // 3. Face the walking direction (shortest turn).
    const moving = v.length();
    if (moving > 0.25) {
      const target = Math.atan2(v.x, v.y);
      let diff = target - p.yaw;
      diff = ((((diff + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
      p.yaw += diff * damp(12, dt);
    }

    // 4. Place the avatar with a cheerful waddle while walking.
    const a = avatar.current;
    if (a) {
      a.position.set(p.x, CHAR_LIFT, p.z);
      a.rotation.y = p.yaw;
    }
    const b = body.current;
    if (b) {
      const amount = reducedMotion ? 0 : Math.min(1, moving / WALK);
      walkPhase.current += dt * (4 + moving * 2.2);
      b.position.y = Math.abs(Math.sin(walkPhase.current)) * 0.16 * amount;
      b.rotation.z = Math.sin(walkPhase.current) * 0.09 * amount;
      b.rotation.x = 0.08 * amount;
    }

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

    // 6. Camera: slow orbit before the game starts, then a soft follow.
    const portrait = size.width < size.height;
    if (!started && !reducedMotion) {
      const t = state.clock.elapsedTime * 0.08;
      const r = portrait ? 30 : 23;
      camera.position.lerp(new THREE.Vector3(Math.sin(t) * r, portrait ? 19 : 14, Math.cos(t) * r), damp(2, dt));
      lookAt.current.lerp(new THREE.Vector3(0, 0, 0), damp(3, dt));
    } else {
      const back = portrait ? 12.5 : 9;
      const up = portrait ? 10 : 7;
      camera.position.lerp(new THREE.Vector3(p.x, up, p.z + back), damp(started ? 3.5 : 20, dt));
      // In portrait, look further ahead so the avatar sits low, clear of the HUD and cards.
      lookAt.current.lerp(new THREE.Vector3(p.x, 0.6, p.z - (portrait ? 4.5 : 1)), damp(5, dt));
    }
    camera.lookAt(lookAt.current);
  });

  return (
    <>
      <Sky />
      <fog attach="fog" args={["#e9a77d", 34, 80]} />
      <hemisphereLight args={["#ffe8cc", "#4d3a33", 1.05]} />
      <directionalLight
        position={[9, 16, 7]}
        intensity={1.9}
        color="#ffd9a8"
        castShadow
        shadow-mapSize={[1024, 1024]}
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
        <mesh key={i} position={[x, 0.3 + s * 0.45, z]} scale={s} rotation={[i, i * 2, 0]} castShadow receiveShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#b6a08a" flatShading roughness={0.95} />
        </mesh>
      ))}
      {LANTERNS.map(([x, z], i) => (
        <Lantern key={i} position={[x, 0.3, z]} />
      ))}
      <Clouds reducedMotion={reducedMotion} />
      {!reducedMotion && (
        <Sparkles count={50} scale={[26, 6, 26]} position={[0, 3, 0]} size={3} speed={0.3} color="#ffd48a" opacity={0.8} />
      )}

      {LANDMARKS.map((l) => (
        <LandmarkPedestal key={l.id} landmark={l} found={discovered.has(l.id)} reducedMotion={reducedMotion} />
      ))}

      <group ref={avatar} scale={CHAR_SCALE}>
        <group ref={body}>
          <HeroCharacter reducedMotion={reducedMotion} floorY={-1.1} />
        </group>
      </group>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  Scenery                                                                   */
/* -------------------------------------------------------------------------- */

/** Dusk gradient dome. */
function Sky() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          top: { value: new THREE.Color("#3b2f57") },
          mid: { value: new THREE.Color("#c9789a") },
          bottom: { value: new THREE.Color("#f6b27a") },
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
  return (
    <group>
      {/* Grass top */}
      <mesh position={[0, 0, 0]} receiveShadow>
        <cylinderGeometry args={[ISLAND_R, ISLAND_R - 0.4, 0.6, 28]} />
        <meshStandardMaterial color="#93b86a" flatShading roughness={0.95} />
      </mesh>
      {/* Soil and rock underside */}
      <mesh position={[0, -1.1, 0]}>
        <cylinderGeometry args={[ISLAND_R - 0.4, ISLAND_R - 1.6, 1.6, 28]} />
        <meshStandardMaterial color="#9a6d4b" flatShading roughness={1} />
      </mesh>
      <mesh position={[0, -5.4, 0]} rotation={[Math.PI, 0.3, 0]}>
        <coneGeometry args={[ISLAND_R - 1.6, 7, 12, 3]} />
        <meshStandardMaterial color="#7d5a45" flatShading roughness={1} />
      </mesh>
      {/* Sandy path ring linking the landmarks */}
      <mesh position={[0, 0.305, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[6.7, 8.1, 64]} />
        <meshStandardMaterial color="#e9d2a4" roughness={1} />
      </mesh>
      {/* Central plaza where you start */}
      <mesh position={[0, 0.31, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[2.4, 6]} />
        <meshStandardMaterial color="#efe2cb" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.315, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.5, 1.62, 6]} />
        <meshBasicMaterial color="#f2a65a" />
      </mesh>
      {/* Spokes from plaza to path */}
      {LANDMARKS.map((l) => {
        const angle = Math.atan2(l.position[0], l.position[1]);
        return (
          <mesh key={l.id} position={[Math.sin(angle) * 4.5, 0.302, Math.cos(angle) * 4.5]} rotation={[-Math.PI / 2, 0, angle]} receiveShadow>
            <planeGeometry args={[0.9, 4.4]} />
            <meshStandardMaterial color="#e9d2a4" roughness={1} />
          </mesh>
        );
      })}
    </group>
  );
}

function Tree({ position, scale, tint }: { position: [number, number, number]; scale: number; tint: number }) {
  const leaf = ["#5f8f4e", "#78a45a", "#d98c5f"][tint];
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.5, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.2, 1, 6]} />
        <meshStandardMaterial color="#7a5038" flatShading />
      </mesh>
      <mesh position={[0, 1.55, 0]} castShadow>
        <coneGeometry args={[0.95, 1.6, 7]} />
        <meshStandardMaterial color={leaf} flatShading roughness={0.9} />
      </mesh>
      <mesh position={[0, 2.3, 0]} castShadow>
        <coneGeometry args={[0.7, 1.2, 7]} />
        <meshStandardMaterial color={leaf} flatShading roughness={0.9} />
      </mesh>
    </group>
  );
}

function Lantern({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.6, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.07, 1.2, 6]} />
        <meshStandardMaterial color="#4a3428" />
      </mesh>
      <mesh position={[0, 1.3, 0]}>
        <boxGeometry args={[0.28, 0.32, 0.28]} />
        <meshStandardMaterial color="#ffe1a6" emissive="#ffb85c" emissiveIntensity={1.6} />
      </mesh>
      <mesh position={[0, 1.5, 0]}>
        <coneGeometry args={[0.24, 0.16, 4]} />
        <meshStandardMaterial color="#4a3428" flatShading />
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
        return { x: Math.sin(a) * r, z: Math.cos(a) * r, y: -3 - (i % 4) * 1.4, s: 1.4 + (i % 3) * 0.5 };
      }),
    [],
  );
  return (
    <group ref={group}>
      {puffs.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]} scale={c.s}>
          {[[0, 0, 0, 1.2], [1.2, -0.2, 0.2, 0.9], [-1.1, -0.25, -0.1, 0.85]].map(([x, y, z, r], j) => (
            <mesh key={j} position={[x, y, z]}>
              <icosahedronGeometry args={[r, 0]} />
              <meshStandardMaterial color="#fff1e4" flatShading roughness={1} />
            </mesh>
          ))}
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

      <group ref={icon} position={[0, 1.75, 0]} rotation={[0, facing, 0]}>
        <LandmarkIcon id={landmark.id} color={landmark.color} reducedMotion={reducedMotion} />
      </group>
    </group>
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
