"use client";

import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { RoundedBox, useTexture } from "@react-three/drei";
import {
  CanvasTexture,
  MathUtils,
  SRGBColorSpace,
  Vector3,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type PerspectiveCamera,
  type PointLight,
} from "three";
import { CHAPTERS, type ChapterId, type DeskObjectId, type DeskView } from "@/components/about/chapters";
import { experience, profile, skills } from "@/data/portfolio";

/**
 * A cosy corner of a creator's studio: desk, laptop, drawing tablet, coffee mug,
 * lamp and a wall shelf. Each chapter of the About page owns one object.
 *
 * Interaction model (no mystery clicks):
 *  1. Primary: the numbered list in the HTML panel drives `view`.
 *  2. Secondary: numbered pins float over each object and select it. They are
 *     plain DOM buttons owned by DeskStage; <PinProjector> moves them every frame.
 *     (drei <Html> was dropped: with this React/drei pair the first instance
 *     mounted rendered empty.)
 *  3. Tertiary: the objects themselves are clickable, with a hover lift.
 * The camera eases toward the selected object every frame (damped lerp).
 */

/** Screen space (CSS px) covered by HTML overlays; the camera frames shots in what is left. */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

export interface StudioDeskProps {
  view: DeskView;
  /** Chapter whose panel is open, or null when only the desk is shown. */
  active: ChapterId | null;
  onSelect: (id: ChapterId) => void;
  reducedMotion?: boolean;
  /** DOM pin elements to position over each chapter object, keyed by chapter. */
  pinRefs?: RefObject<Partial<Record<ChapterId, HTMLElement | null>>>;
  insets?: Insets;
}

/* -------------------------------------------------------------------------- */
/*  Layout                                                                    */
/* -------------------------------------------------------------------------- */

const DESK_TOP = 1.2;
const SURFACE = DESK_TOP + 0.05; // top face of the desk

const C = {
  floor: "#7a5640",
  rug: "#a4553c",
  rugBorder: "#e0a35f",
  wallBack: "#4a362b",
  wallSide: "#3f2e25",
  trim: "#2f231c",
  wood: "#9a6a47",
  woodDark: "#6e4a33",
  metal: "#2b2726",
  laptop: "#b9b4ad",
  mug: "#c4694a",
  cream: "#f3eadb",
  lampShade: "#d98a2b",
  books: ["#c4694a", "#6f7a52", "#d9a066", "#4f6274"],
  gold: "#e3b04b",
  leaf: "#6f7a52",
  leafLight: "#8a9670",
  pot: "#a8825f",
} as const;

/** Where each object sits and where its pin floats. */
const OBJECTS: Record<DeskObjectId, { position: [number, number, number]; pin: [number, number, number] }> = {
  laptop: { position: [0.15, SURFACE, -1.2], pin: [0.15, 2.18, -1.55] },
  tablet: { position: [-1.0, SURFACE, -0.92], pin: [-1.0, 1.62, -0.92] },
  mug: { position: [1.2, SURFACE, -0.85], pin: [1.32, 1.78, -1.1] },
  shelf: { position: [0.45, 2.45, -1.92], pin: [0.45, 3.05, -1.8] },
};

/**
 * Camera shots. `dir` points from the target toward the camera; `distance`
 * is for a ~1:1 canvas and grows on narrower ones so the object still fits.
 */
const SHOTS: Record<ChapterId, { target: [number, number, number]; dir: [number, number, number]; distance: number; fitAspect: number }> = {
  about: { target: [1.3, 1.42, -1.12], dir: [0.55, 0.42, 1], distance: 1.9, fitAspect: 1.1 },
  "tech-stack": { target: [0.15, 1.6, -1.42], dir: [0.12, 0.32, 1], distance: 2.25, fitAspect: 1.2 },
  design: { target: [-1.0, 1.3, -0.92], dir: [-0.25, 1.25, 0.85], distance: 1.75, fitAspect: 1.1 },
  experience: { target: [0.45, 2.62, -1.92], dir: [0.05, 0.08, 1], distance: 2.4, fitAspect: 1.3 },
};

/** Full-screen section: pull every close-up back so the object sits in context. */
const SHOT_PULLBACK = 1.45;

const OVERVIEW = { target: new Vector3(0, 1.55, -0.35), dir: new Vector3(0.62, 0.5, 1).normalize(), halfWidth: 3.35, halfHeight: 2.35 };

/* -------------------------------------------------------------------------- */
/*  Scene                                                                     */
/* -------------------------------------------------------------------------- */

export default function StudioDesk({ view, active, onSelect, reducedMotion = false, pinRefs, insets = NO_INSETS }: StudioDeskProps) {
  const chapterFor = (object: DeskObjectId) => CHAPTERS.find((c) => c.object === object)!;
  const selectable = (object: DeskObjectId) => {
    const chapter = chapterFor(object);
    return { onSelect: () => onSelect(chapter.id), active: chapter.id === active };
  };

  return (
    <>
      <CameraRig view={view} reducedMotion={reducedMotion} insets={insets} />

      {/* Warm evening light: soft fill, a key from the window side, and the desk lamp. */}
      <ambientLight intensity={0.45} color="#ffe2c4" />
      <hemisphereLight args={["#ffd7a3", "#2a1d16", 0.5]} />
      <directionalLight position={[4, 6, 5]} intensity={1.1} color="#ffd9b0" />
      <directionalLight position={[-5, 3, 1]} intensity={0.35} color="#8fa6d6" />

      <Room />
      <Desk />
      <Lamp reducedMotion={reducedMotion} />

      <Selectable {...selectable("laptop")} position={OBJECTS.laptop.position} ring={[0.72, 0.76]}>
        <Laptop />
      </Selectable>
      <Selectable {...selectable("tablet")} position={OBJECTS.tablet.position} ring={[0.58, 0.62]}>
        <Tablet />
      </Selectable>
      <Selectable {...selectable("mug")} position={OBJECTS.mug.position} ring={[0.2, 0.235]}>
        <MugAndFrame reducedMotion={reducedMotion} />
      </Selectable>
      <Selectable {...selectable("shelf")} position={OBJECTS.shelf.position} ring={null}>
        <Shelf />
      </Selectable>

      {pinRefs && <PinProjector pinRefs={pinRefs} />}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  Camera                                                                    */
/* -------------------------------------------------------------------------- */

function CameraRig({ view, reducedMotion, insets }: { view: DeskView; reducedMotion: boolean; insets: Insets }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const { width, height } = useThree((s) => s.size);

  const goalPos = useRef(new Vector3());
  const goalTarget = useRef(new Vector3());
  const basePos = useRef(new Vector3());
  const lookAt = useRef(new Vector3());
  const parallax = useRef(new Vector3());
  const offset = useRef({ x: 0, y: 0 });
  const ready = useRef(false);
  const { top, right, bottom, left } = insets;

  // Recompute the shot whenever the view or the canvas shape changes.
  useEffect(() => {
    if (!width || !height) return;
    // Free area left over by the overlays (never below 40% of the canvas).
    const freeW = Math.max(width * 0.4, width - left - right);
    const freeH = Math.max(height * 0.4, height - top - bottom);
    const aspect = freeW / freeH;
    const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const tanV = tan * (freeH / height); // vertical half-angle the free area spans
    const shrink = height / freeH; // pull back so the object fits the free area

    if (view === "overview") {
      const distance = Math.max(OVERVIEW.halfHeight / tanV, OVERVIEW.halfWidth / (tanV * aspect));
      goalTarget.current.copy(OVERVIEW.target);
      goalPos.current.copy(OVERVIEW.dir).multiplyScalar(distance).add(OVERVIEW.target);
    } else {
      const shot = SHOTS[view];
      const distance = shot.distance * SHOT_PULLBACK * Math.max(1, shot.fitAspect / aspect) * shrink;
      goalTarget.current.set(...shot.target);
      goalPos.current.set(...shot.dir).normalize().multiplyScalar(distance).add(goalTarget.current);
    }

    if (!ready.current) {
      // First frame: start a little further out and glide in.
      basePos.current.copy(goalPos.current).multiplyScalar(reducedMotion ? 1 : 1.18);
      lookAt.current.copy(goalTarget.current);
      ready.current = true;
    }
  }, [view, width, height, camera, reducedMotion, top, right, bottom, left]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.1);
    const k = reducedMotion ? 1 : 1 - Math.exp(-3.2 * dt);
    basePos.current.lerp(goalPos.current, k);
    lookAt.current.lerp(goalTarget.current, k);

    // Gentle parallax from the pointer, only while hovering the canvas.
    const px = reducedMotion ? 0 : state.pointer.x * 0.18;
    const py = reducedMotion ? 0 : state.pointer.y * 0.1;
    parallax.current.x = MathUtils.damp(parallax.current.x, px, 3, dt);
    parallax.current.y = MathUtils.damp(parallax.current.y, py, 3, dt);

    camera.position.copy(basePos.current).add(parallax.current);
    camera.lookAt(lookAt.current);

    // Centre the image in the free area by sliding the projection window.
    offset.current.x = MathUtils.damp(offset.current.x, (right - left) / 2, reducedMotion ? 50 : 4, dt);
    offset.current.y = MathUtils.damp(offset.current.y, (bottom - top) / 2, reducedMotion ? 50 : 4, dt);
    if (width && height) camera.setViewOffset(width, height, offset.current.x, offset.current.y, width, height);
  });

  useEffect(() => () => camera.clearViewOffset(), [camera]);

  return null;
}

/* -------------------------------------------------------------------------- */
/*  Interaction helpers                                                       */
/* -------------------------------------------------------------------------- */

function Selectable({
  children,
  position,
  onSelect,
  active,
  ring = [0.5, 0.62],
}: {
  children: ReactNode;
  position: [number, number, number];
  onSelect: () => void;
  active: boolean;
  /** Inner/outer radius of the highlight ring on the desk, or null for none. */
  ring?: [number, number] | null;
}) {
  const group = useRef<Group>(null);
  const ringRef = useRef<Mesh>(null);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    document.body.style.cursor = hovered ? "pointer" : "auto";
    return () => void (document.body.style.cursor = "auto");
  }, [hovered]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.1);
    if (group.current) {
      const lift = hovered ? 0.035 : 0;
      group.current.position.y = MathUtils.damp(group.current.position.y, position[1] + lift, 10, dt);
    }
    if (ringRef.current) {
      const m = ringRef.current.material as MeshBasicMaterial;
      m.opacity = MathUtils.damp(m.opacity, active ? 0.3 : hovered ? 0.18 : 0, 8, dt);
    }
  });

  return (
    <group
      ref={group}
      position={position}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        if (e.pointerType !== "touch") setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      {children}
      {/* Soft lantern ring under the active object */}
      {ring && (
        <mesh ref={ringRef} position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <ringGeometry args={[ring[0], ring[1], 48]} />
          <meshBasicMaterial color="#f0a94b" transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

/** Projects each chapter's pin anchor to screen space and moves its DOM pin there. */
function PinProjector({ pinRefs }: { pinRefs: RefObject<Partial<Record<ChapterId, HTMLElement | null>>> }) {
  const camera = useThree((s) => s.camera);
  const { width, height } = useThree((s) => s.size);
  const v = useMemo(() => new Vector3(), []);

  useFrame(() => {
    const pins = pinRefs.current;
    if (!pins) return;
    for (const c of CHAPTERS) {
      const el = pins[c.id];
      if (!el) continue;
      v.set(...OBJECTS[c.object].pin).project(camera);
      const inFront = v.z > -1 && v.z < 1;
      const x = (v.x * 0.5 + 0.5) * width;
      const y = (-v.y * 0.5 + 0.5) * height;
      const visible = inFront && x > -40 && x < width + 40 && y > -20 && y < height + 20;
      el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
      el.style.opacity = visible ? "1" : "0";
      el.style.pointerEvents = visible ? "auto" : "none";
    }
  });

  return null;
}

/* -------------------------------------------------------------------------- */
/*  Canvas textures                                                           */
/* -------------------------------------------------------------------------- */

function useCanvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (ctx) draw(ctx, width, height);
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
    // `draw` is a module-level function per call site, so width/height are the only inputs.
  }, [width, height]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

/** Code editor showing the real tech stack from portfolio.ts. */
function drawCodeScreen(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#1d1a20";
  ctx.fillRect(0, 0, w, h);
  // window chrome
  ctx.fillStyle = "#2a2630";
  ctx.fillRect(0, 0, w, 44);
  ["#e0705a", "#e3b04b", "#8aa36b"].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(28 + i * 26, 22, 8, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = "#b2a594";
  ctx.font = "20px ui-monospace, Menlo, Consolas, monospace";
  ctx.fillText("tech-stack.ts", 120, 29);

  const byId = (id: string) => skills.find((s) => s.id === id)?.skills ?? [];
  const lines: Array<Array<[string, string]>> = [
    [["// what I build with", "#7d7468"]],
    [["export const ", "#e07a3f"], ["stack", "#f3eadb"], [" = {", "#b2a594"]],
    [["  languages", "#9aa585"], [": [", "#b2a594"]],
    ...byId("programming").map((s, i, a) => [["    ", ""], [`"${s}"`, "#f0a94b"], [i < a.length - 1 ? "," : "", "#b2a594"]] as Array<[string, string]>),
    [["  ],", "#b2a594"]],
    [["  frameworks", "#9aa585"], [": [", "#b2a594"], [byId("frameworks").map((s) => `"${s}"`).join(", "), "#f0a94b"], ["],", "#b2a594"]],
    [["  tools", "#9aa585"], [": [", "#b2a594"]],
    [["    ", ""], [byId("tools").slice(0, 3).map((s) => `"${s}"`).join(", ") + ",", "#f0a94b"]],
    [["    ", ""], [byId("tools").slice(3).map((s) => `"${s}"`).join(", "), "#f0a94b"]],
    [["  ],", "#b2a594"]],
    [["};", "#b2a594"]],
  ];

  ctx.font = "24px ui-monospace, Menlo, Consolas, monospace";
  const lineH = 34;
  lines.forEach((segments, row) => {
    const y = 90 + row * lineH;
    ctx.fillStyle = "#5a5260";
    ctx.fillText(String(row + 1).padStart(2, " "), 18, y);
    let x = 70;
    for (const [text, color] of segments) {
      if (!text) continue;
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
      x += ctx.measureText(text).width;
    }
  });
  // blinking-style cursor block
  ctx.fillStyle = "#f0a94b";
  ctx.fillRect(70, 90 + lines.length * lineH - 22, 13, 26);
}

/** Sketch on the drawing tablet: wireframes, an infographic doodle and swatches. */
function drawSketch(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#f6efe3";
  ctx.fillRect(0, 0, w, h);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // frame / artboard
  ctx.strokeStyle = "#3b2a22";
  ctx.lineWidth = 4;
  ctx.strokeRect(30, 30, w * 0.55, h - 60);
  // header bar + text lines
  ctx.fillStyle = "#c4694a";
  ctx.fillRect(48, 50, w * 0.55 - 36, 36);
  ctx.fillStyle = "#3b2a22";
  for (let i = 0; i < 4; i++) ctx.fillRect(48, 110 + i * 22, (w * 0.55 - 36) * (i % 2 ? 0.6 : 0.85), 8);
  // bar chart doodle
  const base = h - 70;
  [70, 120, 90, 150].forEach((bh, i) => {
    ctx.fillStyle = ["#d9a066", "#6f7a52", "#c4694a", "#f0a94b"][i];
    ctx.fillRect(56 + i * 52, base - bh, 34, bh);
  });
  // pie doodle
  const cx = w * 0.8;
  const cy = h * 0.34;
  const slices: Array<[number, string]> = [[0.42, "#c4694a"], [0.33, "#6f7a52"], [0.25, "#f0a94b"]];
  let start = -Math.PI / 2;
  for (const [part, color] of slices) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 70, start, start + part * Math.PI * 2);
    ctx.fill();
    start += part * Math.PI * 2;
  }
  // swatches
  ["#1b1816", "#c4694a", "#f0a94b", "#6f7a52", "#f3eadb"].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(w * 0.66 + i * 36, h - 70, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#3b2a22";
    ctx.lineWidth = 2;
    ctx.stroke();
  });
  // pen squiggle
  ctx.strokeStyle = "#3b2a22";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.64, h * 0.62);
  ctx.bezierCurveTo(w * 0.72, h * 0.5, w * 0.8, h * 0.74, w * 0.92, h * 0.6);
  ctx.stroke();
}

/** Dusk sky for the window. */
function drawDusk(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#1f2b4a");
  g.addColorStop(0.6, "#4a4a6e");
  g.addColorStop(1, "#d98a5b");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#f3eadb";
  ctx.beginPath();
  ctx.arc(w * 0.7, h * 0.28, 16, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 14; i++) {
    const x = ((i * 73) % w) + 6;
    const y = ((i * 41) % (h * 0.5)) + 6;
    ctx.fillRect(x, y, 2, 2);
  }
}

/* -------------------------------------------------------------------------- */
/*  Props                                                                     */
/* -------------------------------------------------------------------------- */

const Matte = ({ color, roughness = 0.85 }: { color: string; roughness?: number }) => (
  <meshStandardMaterial color={color} roughness={roughness} metalness={0} />
);

function Room() {
  const dusk = useCanvasTexture(256, 256, drawDusk);
  return (
    <group>
      {/* Floor slab */}
      <RoundedBox args={[6.4, 0.3, 4.6]} radius={0.08} smoothness={3} position={[0, -0.15, 0]}>
        <Matte color={C.floor} />
      </RoundedBox>
      {/* Rug */}
      <mesh position={[0.2, 0.006, 0.35]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.5, 48]} />
        <Matte color={C.rug} />
      </mesh>
      <mesh position={[0.2, 0.008, 0.35]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.25, 1.31, 64]} />
        <Matte color={C.rugBorder} />
      </mesh>

      {/* Walls */}
      <mesh position={[0, 2.3, -2.2]}>
        <boxGeometry args={[6.4, 4.6, 0.2]} />
        <Matte color={C.wallBack} />
      </mesh>
      <mesh position={[-3.1, 2.3, 0]}>
        <boxGeometry args={[0.2, 4.6, 4.6]} />
        <Matte color={C.wallSide} />
      </mesh>
      {/* Skirting */}
      <mesh position={[0, 0.08, -2.08]}>
        <boxGeometry args={[6.4, 0.16, 0.04]} />
        <Matte color={C.trim} />
      </mesh>

      {/* Window on the side wall: dusk outside */}
      <group position={[-2.99, 2.15, -0.2]} rotation={[0, Math.PI / 2, 0]}>
        <mesh>
          <planeGeometry args={[1.5, 1.2]} />
          <meshBasicMaterial map={dusk} toneMapped={false} />
        </mesh>
        {[
          { p: [0, 0.63, 0.02], s: [1.66, 0.08, 0.06] },
          { p: [0, -0.63, 0.02], s: [1.66, 0.08, 0.06] },
          { p: [0.79, 0, 0.02], s: [0.08, 1.34, 0.06] },
          { p: [-0.79, 0, 0.02], s: [0.08, 1.34, 0.06] },
          { p: [0, 0, 0.02], s: [0.04, 1.2, 0.04] },
          { p: [0, -0.7, 0.08], s: [1.8, 0.05, 0.2] },
        ].map((b, i) => (
          <mesh key={i} position={b.p as [number, number, number]}>
            <boxGeometry args={b.s as [number, number, number]} />
            <Matte color={C.cream} roughness={0.7} />
          </mesh>
        ))}
      </group>

      <FloorPlant position={[-2.45, 0, -1.6]} />
    </group>
  );
}

function FloorPlant({ position }: { position: [number, number, number] }) {
  const leaves: Array<[number, number, number, number, number]> = [
    [0, 1.05, 0, 0, 0],
    [-0.2, 0.9, 0.05, 0, 0.6],
    [0.2, 0.88, -0.02, 0, -0.6],
    [0.04, 0.85, 0.2, 0.6, 0],
    [-0.05, 0.82, -0.2, -0.6, 0],
  ];
  return (
    <group position={position}>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.28, 0.22, 0.5, 24]} />
        <Matte color={C.pot} />
      </mesh>
      {leaves.map(([x, y, z, rx, rz], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[rx, 0, rz]} scale={[0.45, 1, 0.2]}>
          <sphereGeometry args={[0.34, 16, 12]} />
          <Matte color={i % 2 ? C.leafLight : C.leaf} />
        </mesh>
      ))}
    </group>
  );
}

function Desk() {
  const legs: Array<[number, number]> = [
    [-1.55, -1.85],
    [-1.55, -0.6],
  ];
  return (
    <group>
      <RoundedBox args={[3.5, 0.1, 1.5]} radius={0.03} smoothness={3} position={[0.15, DESK_TOP, -1.22]}>
        <Matte color={C.wood} roughness={0.7} />
      </RoundedBox>
      {legs.map(([x, z], i) => (
        <mesh key={i} position={[x, DESK_TOP / 2, z]}>
          <boxGeometry args={[0.08, DESK_TOP, 0.08]} />
          <Matte color={C.metal} roughness={0.5} />
        </mesh>
      ))}
      {/* Drawer unit */}
      <RoundedBox args={[0.9, DESK_TOP - 0.06, 1.35]} radius={0.03} smoothness={3} position={[1.4, (DESK_TOP - 0.06) / 2, -1.22]}>
        <Matte color={C.woodDark} />
      </RoundedBox>
      {[0.3, 0.68].map((y) => (
        <group key={y}>
          <mesh position={[1.4, y + 0.1, -0.535]}>
            <boxGeometry args={[0.82, 0.32, 0.02]} />
            <Matte color={C.wood} />
          </mesh>
          <mesh position={[1.4, y + 0.14, -0.515]}>
            <boxGeometry args={[0.24, 0.035, 0.03]} />
            <Matte color={C.metal} roughness={0.4} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Laptop() {
  const screen = useCanvasTexture(640, 420, drawCodeScreen);
  const tilt = -0.22;
  return (
    <group>
      {/* Base */}
      <RoundedBox args={[1.15, 0.045, 0.78]} radius={0.02} smoothness={3} position={[0, 0.0225, 0]}>
        <Matte color={C.laptop} roughness={0.45} />
      </RoundedBox>
      {/* Keyboard + trackpad */}
      <mesh position={[0, 0.047, -0.08]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.98, 0.36]} />
        <Matte color="#3a3634" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.047, 0.24]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.36, 0.2]} />
        <Matte color="#a9a49d" roughness={0.5} />
      </mesh>
      {/* Lid hinged at the back edge */}
      <group position={[0, 0.045, -0.38]} rotation={[tilt, 0, 0]}>
        <RoundedBox args={[1.15, 0.74, 0.035]} radius={0.02} smoothness={3} position={[0, 0.37, -0.018]}>
          <Matte color={C.laptop} roughness={0.45} />
        </RoundedBox>
        <mesh position={[0, 0.375, 0.001]}>
          <planeGeometry args={[1.05, 0.66]} />
          <meshBasicMaterial map={screen} toneMapped={false} />
        </mesh>
      </group>
      {/* Screen glow on the desk */}
      <pointLight position={[0, 0.45, 0.1]} intensity={0.6} distance={1.6} decay={2} color="#ffd6a0" />
    </group>
  );
}

function Tablet() {
  const sketch = useCanvasTexture(512, 360, drawSketch);
  return (
    <group rotation={[0, 0.32, 0]}>
      {/* Closed sketchbook underneath */}
      <RoundedBox args={[0.86, 0.05, 0.62]} radius={0.015} smoothness={2} position={[0.04, 0.025, 0.03]} rotation={[0, -0.12, 0]}>
        <Matte color="#6f7a52" />
      </RoundedBox>
      {/* Tablet */}
      <RoundedBox args={[0.8, 0.03, 0.58]} radius={0.012} smoothness={3} position={[0, 0.065, 0]}>
        <Matte color="#2b2726" roughness={0.4} />
      </RoundedBox>
      <mesh position={[0, 0.0815, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.72, 0.5]} />
        <meshBasicMaterial map={sketch} toneMapped={false} />
      </mesh>
      {/* Stylus */}
      <mesh position={[0.48, 0.094, 0.05]} rotation={[Math.PI / 2, 0, 0.25]}>
        <cylinderGeometry args={[0.014, 0.01, 0.52, 10]} />
        <Matte color={C.cream} roughness={0.5} />
      </mesh>
    </group>
  );
}

function MugAndFrame({ reducedMotion }: { reducedMotion: boolean }) {
  const steam = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!steam.current || reducedMotion) return;
    steam.current.children.forEach((child, i) => {
      const t = (clock.elapsedTime * 0.35 + i / 3) % 1;
      child.position.y = 0.3 + t * 0.35;
      child.position.x = Math.sin((t + i) * 6) * 0.03;
      const s = 0.6 + t * 0.9;
      child.scale.setScalar(s);
      ((child as Mesh).material as MeshBasicMaterial).opacity = Math.sin(t * Math.PI) * 0.16;
    });
  });

  return (
    <group>
      {/* Mug */}
      <mesh position={[0, 0.13, 0]}>
        <cylinderGeometry args={[0.12, 0.11, 0.26, 32]} />
        <Matte color={C.mug} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.245, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.105, 32]} />
        <Matte color="#4a2a1a" roughness={0.3} />
      </mesh>
      <mesh position={[0.13, 0.14, 0]} rotation={[0, 0, 0]}>
        <torusGeometry args={[0.06, 0.018, 10, 24]} />
        <Matte color={C.mug} roughness={0.55} />
      </mesh>
      {/* Steam */}
      <group ref={steam}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[0, 0.3, 0]}>
            <sphereGeometry args={[0.028, 12, 10]} />
            <meshBasicMaterial color="#f3eadb" transparent opacity={0} depthWrite={false} />
          </mesh>
        ))}
      </group>

      {/* Framed personal portrait on the desk */}
      <group position={[0.28, 0, -0.5]} rotation={[0, -0.35, 0]}>
        <group rotation={[-0.12, 0, 0]}>
          <RoundedBox args={[0.42, 0.5, 0.04]} radius={0.015} smoothness={2} position={[0, 0.25, 0]}>
            <Matte color={C.woodDark} />
          </RoundedBox>
          <Suspense
            fallback={
              <mesh position={[0, 0.25, 0.021]}>
                <planeGeometry args={[0.32, 0.4]} />
                <Matte color={C.cream} />
              </mesh>
            }
          >
            <FramePhoto />
          </Suspense>
        </group>
      </group>
    </group>
  );
}

const DESK_PHOTO_SRC = "/images/about/desk-portrait.jpg";
const FRAME_PHOTO_W = 0.3;
const FRAME_PHOTO_H = 0.38;

/**
 * Renders Diayu's portrait inside the 3D desk photo frame with aspect-ratio-preserving
 * cover crop UVs so the image fills the 4:5 portrait frame without stretching.
 */
function FramePhoto() {
  const source = useTexture(DESK_PHOTO_SRC);

  const cropped = useMemo(() => {
    const tex = source.clone();
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;

    const img = tex.image as { width?: number; height?: number } | undefined;
    if (img?.width && img?.height) {
      const imgAspect = img.width / img.height;
      const frameAspect = FRAME_PHOTO_W / FRAME_PHOTO_H;
      if (imgAspect > frameAspect) {
        const repeatX = frameAspect / imgAspect;
        tex.repeat.set(repeatX, 1);
        tex.offset.set((1 - repeatX) / 2, 0);
      } else {
        const repeatY = imgAspect / frameAspect;
        tex.repeat.set(1, repeatY);
        tex.offset.set(0, (1 - repeatY) / 2);
      }
    }
    tex.needsUpdate = true;
    return tex;
  }, [source]);

  useEffect(() => () => cropped.dispose(), [cropped]);

  return (
    <>
      <mesh position={[0, 0.25, 0.021]}>
        <planeGeometry args={[0.32, 0.4]} />
        <Matte color={C.cream} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.25, 0.023]}>
        <planeGeometry args={[FRAME_PHOTO_W, FRAME_PHOTO_H]} />
        <meshBasicMaterial map={cropped} toneMapped={false} />
      </mesh>
    </>
  );
}

function Shelf() {
  // One book per organization from portfolio.ts, plus a trophy for the awards.
  const books = experience.map((org, i) => ({
    key: org.organization,
    color: C.books[i % C.books.length],
    height: 0.42 + ((i * 7) % 4) * 0.05,
    width: 0.1 + (i % 2) * 0.03,
  }));
  let x = -0.55;

  return (
    <group>
      {/* Plank and brackets */}
      <RoundedBox args={[2.1, 0.06, 0.36]} radius={0.015} smoothness={2} position={[0, 0, 0.06]}>
        <Matte color={C.wood} />
      </RoundedBox>
      {[-0.8, 0.8].map((bx) => (
        <mesh key={bx} position={[bx, -0.12, -0.04]}>
          <boxGeometry args={[0.04, 0.2, 0.18]} />
          <Matte color={C.metal} roughness={0.5} />
        </mesh>
      ))}

      {books.map((b, i) => {
        const bx = x + b.width / 2;
        x += b.width + 0.015;
        const lean = i === books.length - 1 ? -0.16 : 0;
        return (
          <RoundedBox
            key={b.key}
            args={[b.width, b.height, 0.28]}
            radius={0.012}
            smoothness={2}
            position={[bx + (lean ? 0.03 : 0), 0.03 + b.height / 2, 0.06]}
            rotation={[0, 0, lean]}
          >
            <Matte color={b.color} />
          </RoundedBox>
        );
      })}

      {/* Trophy */}
      <group position={[0.45, 0.03, 0.08]}>
        <mesh position={[0, 0.03, 0]}>
          <boxGeometry args={[0.16, 0.06, 0.12]} />
          <Matte color={C.woodDark} />
        </mesh>
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry args={[0.018, 0.025, 0.12, 12]} />
          <meshStandardMaterial color={C.gold} roughness={0.3} metalness={0.6} />
        </mesh>
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.09, 0.04, 0.16, 24]} />
          <meshStandardMaterial color={C.gold} roughness={0.3} metalness={0.6} />
        </mesh>
      </group>

      {/* Tiny succulent */}
      <group position={[0.8, 0.03, 0.06]}>
        <mesh position={[0, 0.07, 0]}>
          <cylinderGeometry args={[0.08, 0.06, 0.14, 16]} />
          <Matte color={C.cream} />
        </mesh>
        <mesh position={[0, 0.18, 0]} scale={[1, 0.7, 1]}>
          <sphereGeometry args={[0.09, 14, 10]} />
          <Matte color={C.leaf} />
        </mesh>
      </group>
    </group>
  );
}

function Lamp({ reducedMotion }: { reducedMotion: boolean }) {
  const light = useRef<PointLight>(null);
  useFrame(({ clock }) => {
    if (!light.current) return;
    const f = reducedMotion ? 0 : Math.sin(clock.elapsedTime * 2.3) * 0.15 + Math.sin(clock.elapsedTime * 7.1) * 0.08;
    light.current.intensity = 3.2 + f;
  });

  return (
    <group position={[-1.3, SURFACE, -1.72]}>
      <mesh position={[0, 0.025, 0]}>
        <cylinderGeometry args={[0.16, 0.18, 0.05, 28]} />
        <Matte color={C.metal} roughness={0.45} />
      </mesh>
      {/* Lower and upper arm */}
      <mesh position={[0.06, 0.3, 0]} rotation={[0, 0, -0.25]}>
        <cylinderGeometry args={[0.018, 0.018, 0.56, 10]} />
        <Matte color={C.metal} roughness={0.45} />
      </mesh>
      <mesh position={[0.24, 0.63, 0.06]} rotation={[0.35, 0, -1.05]}>
        <cylinderGeometry args={[0.016, 0.016, 0.42, 10]} />
        <Matte color={C.metal} roughness={0.45} />
      </mesh>
      {/* Shade aimed at the desk */}
      <group position={[0.44, 0.7, 0.16]} rotation={[0.55, 0, -0.45]}>
        <mesh>
          <coneGeometry args={[0.15, 0.2, 24, 1, true]} />
          <meshStandardMaterial color={C.lampShade} roughness={0.6} side={2} />
        </mesh>
        <mesh position={[0, -0.06, 0]}>
          <sphereGeometry args={[0.05, 14, 10]} />
          <meshBasicMaterial color="#fff1d6" toneMapped={false} />
        </mesh>
        <pointLight ref={light} position={[0, -0.14, 0]} intensity={3.2} distance={3.2} decay={2} color="#ffbe6e" />
      </group>
    </group>
  );
}
