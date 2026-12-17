"use client";

import { useEffect, useMemo, useRef, type Ref } from "react";
import {
  CanvasTexture,
  DoubleSide,
  ExtrudeGeometry,
  Path,
  SRGBColorSpace,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  type Group,
  type Mesh,
} from "three";
import { BlobShadow, useInteraction } from "./avatarShared";
import { useCharacterRig } from "./useCharacterRig";

/**
 * Diayu's 3D chibi avatar, sculpted from clay-style primitives and procedural textures
 * to match the reference render:
 * - Soft matte-black hijab with peaked forehead arch, inner black ciput band,
 *   side vertical drape fold, and 3-layer draped shawl over the shoulders and upper chest
 * - Plump round-cheeked chibi face, dark-brown arched brows, expressive chocolate-brown
 *   blinking eyes with upper-left catchlights, cute button nose, warm coral blush, and
 *   gentle terracotta-rose smile
 * - Chunky dark espresso-brown Boston / rounded-wayfarer frames with outer corner lugs
 *   and subtle glossy lenses
 * - Matte-black PDH uniform tunic with continuous curved royal-blue yoke/placket piping,
 *   5 rimmed center buttons, right-chest white embroidered badge, two pleated V-flap chest
 *   pockets with buttons, banded sleeves with distinct left (circular) and right (triangular)
 *   white emblem patches, straight black trousers, and satin dark-brown shoes.
 *
 * Group hierarchy (animated by `useCharacterRig`):
 *   root ─ legs, torso (breathes) ─ jacket + 3-layer hijab drape
 *        ├ arms (right/viewer-right one waves)
 *        └ head (tracks cursor) ─ sculpted face, hijab + ciput, Boston glasses, eyes (blink)
 */

/* -------------------------------------------------------------------------- */
/*  Palette & layout constants                                                */
/* -------------------------------------------------------------------------- */

const C = {
  skin: "#f3c197",
  nose: "#ebb086",
  cheek: "#ea8c7d",
  lip: "#b66452",
  lipShadow: "#d89a78",
  brow: "#311e14",
  lash: "#24150e",
  sclera: "#fbf7f2",
  iris: "#522813",
  pupil: "#160a05",
  frame: "#3e2316",
  hijab: "#1f2024",
  hijabInner: "#16171b",
  hijabFold: "#26272c",
  jacket: "#1e1f24",
  jacketPanel: "#25262d",
  jacketSeam: "#2e3038",
  piping: "#2162db",
  button: "#2b2d34",
  buttonRim: "#3f414b",
  badgeWhite: "#e6e4de",
  pants: "#191a1e",
  shoes: "#2e170e",
} as const;

/** Soft clay-like materials matching the reference render. */
const Fabric = ({ color }: { color: string }) => <meshStandardMaterial color={color} roughness={0.9} metalness={0.0} />;
const Skin = ({ color = C.skin }: { color?: string }) => <meshStandardMaterial color={color} roughness={0.58} metalness={0.0} />;

/* ---- Torso geometry: gently flared A-line black PDH tunic ---- */
const TORSO_BOTTOM = -0.52;
const TORSO_HEIGHT = 0.94;
const R_BOTTOM = 0.46;
const R_TOP = 0.355;
const TAPER = (R_BOTTOM - R_TOP) / TORSO_HEIGHT;

/** Computes the torso cylinder radius at body-space height `y`. */
const shirtR = (y: number): number => R_BOTTOM - (y - TORSO_BOTTOM) * TAPER;

/**
 * Computes position and Euler rotation so a surface detail sits flush against
 * the curved tapered shirt torso at `(x, y)`.
 *
 * @param x - Horizontal offset in body space.
 * @param y - Vertical coordinate in body space.
 * @param lift - Radial offset outward from the shirt surface.
 */
function onShirt(x: number, y: number, lift = 0.006) {
  const r = shirtR(y);
  const a = Math.asin(Math.max(-0.95, Math.min(0.95, x / r)));
  return {
    position: [Math.sin(a) * (r + lift), y, Math.cos(a) * (r + lift)] as [number, number, number],
    rotation: [-Math.atan(TAPER), a, 0] as [number, number, number],
  };
}

/* ---- Face geometry: wider, plump chibi ellipsoid centred at FACE.z ---- */
const FACE = { rx: 0.525, ry: 0.485, rz: 0.39, z: 0.21 };

/**
 * Computes the Z coordinate on the front face surface at `(x, y)` so facial
 * features sit cleanly on the skin without floating or clipping.
 */
const faceZ = (x: number, y: number, lift = 0): number =>
  FACE.z + FACE.rz * Math.sqrt(Math.max(0, 1 - (x / FACE.rx) ** 2 - (y / FACE.ry) ** 2)) + lift;

const ARM_REST = 0.14;
const SHOULDER: [number, number] = [0.47, 0.36];
const HEAD_Y = 1.15;

/* -------------------------------------------------------------------------- */
/*  Offscreen Canvas & Procedural Geometry Helpers                            */
/* -------------------------------------------------------------------------- */

/**
 * Safely creates an offscreen 2D canvas and rendering context with explicit null handling.
 *
 * @param width - Pixel width.
 * @param height - Pixel height.
 * @param label - Diagnostic label for warnings.
 */
function createOffscreenCanvas(
  width: number,
  height: number,
  label: string,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  try {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      console.warn(`[PrimitiveAvatar] 2D canvas context unavailable for ${label}.`);
      return null;
    }
    return { canvas, ctx };
  } catch (error) {
    console.warn(`[PrimitiveAvatar] Failed to create offscreen canvas for ${label}.`, error);
    return null;
  }
}

/**
 * Generates the crisp procedural texture for the black PDH tunic cylinder:
 * - Matte charcoal-black fabric with subtle center placket seam lines
 * - Continuous royal-blue horizontal yoke piping that curves smoothly 90° down
 *   along the right side of the center button placket all the way to the hem
 * - White-outlined horizontal chest badge (`SAYE`) on viewer's left above the blue piping
 *
 * Mapped onto `CylinderGeometry` with `rotation={[0, Math.PI, 0]}` so `u = 0.5` is
 * exact front center (`+Z`), `u < 0.5` is viewer's left (`-X`), and `u > 0.5` is viewer's right (`+X`).
 */
function useShirtTexture(): CanvasTexture | null {
  const texture = useMemo(() => {
    const w = 1024;
    const h = 512;
    const surface = createOffscreenCanvas(w, h, "pdh-shirt");
    if (!surface) return null;
    const { canvas, ctx } = surface;

    const py = (worldY: number) => ((TORSO_BOTTOM + TORSO_HEIGHT - worldY) / TORSO_HEIGHT) * h;
    const cx = w * 0.5;

    // 1. Base matte charcoal-black fabric
    ctx.fillStyle = C.jacket;
    ctx.fillRect(0, 0, w, h);

    // 2. Subtle center button placket band (vertical strip along front center)
    ctx.fillStyle = "#1a1b20";
    ctx.fillRect(cx - 22, py(0.24), 40, h - py(0.24));

    ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 22, py(0.22));
    ctx.lineTo(cx - 22, h);
    ctx.moveTo(cx + 18, py(0.22));
    ctx.lineTo(cx + 18, h);
    ctx.stroke();

    // 3. Continuous royal-blue piping (yoke horizontal + smooth 90° bend down right edge of placket)
    const pipeY = py(0.185);
    const placketRightX = cx + 18;
    const cornerR = 16;

    ctx.strokeStyle = C.piping;
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Viewer's left horizontal blue piping meeting left edge of placket
    ctx.beginPath();
    ctx.moveTo(w * 0.32, pipeY);
    ctx.lineTo(cx - 22, pipeY);
    ctx.stroke();

    // Viewer's right horizontal blue piping curving smoothly 90° down along the placket to the hem
    ctx.beginPath();
    ctx.moveTo(w * 0.68, pipeY);
    ctx.lineTo(placketRightX + cornerR, pipeY);
    ctx.quadraticCurveTo(placketRightX, pipeY, placketRightX, pipeY + cornerR);
    ctx.lineTo(placketRightX, h - 6);
    ctx.stroke();

    // 4. Viewer's LEFT chest (-X, u < 0.5): crisp white-outlined rectangular chest badge above blue piping
    ctx.save();
    ctx.translate(cx - 88, py(0.255));
    ctx.strokeStyle = C.badgeWhite;
    ctx.fillStyle = "#18191e";
    ctx.lineWidth = 3;

    const bw = 62;
    const bh = 26;
    ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
    ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);

    // Inner horizontal divider & crisp white micro-lettering matching reference tag
    ctx.beginPath();
    ctx.moveTo(-bw / 2 + 4, 2);
    ctx.lineTo(bw / 2 - 4, 2);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = C.badgeWhite;
    ctx.font = "700 11px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SAYE", 0, -4);
    ctx.font = "600 8px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("HIMAKOM", 0, 8);
    ctx.restore();

    // 5. Subtle bottom hem stitch line
    ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, h - 14);
    ctx.lineTo(w, h - 14);
    ctx.stroke();

    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

/**
 * Generates distinct circular (viewer's left sleeve) and triangular/shield (viewer's right sleeve)
 * white embroidered emblem patches matching the reference render.
 */
function useSleevePatchTextures(): { left: CanvasTexture | null; right: CanvasTexture | null } {
  const textures = useMemo(() => {
    const size = 256;
    const c = size / 2;

    // Left sleeve (viewer's left, side = -1): circular ornate white crest emblem
    let left: CanvasTexture | null = null;
    const leftSurface = createOffscreenCanvas(size, size, "left-sleeve-patch");
    if (leftSurface) {
      const { canvas, ctx } = leftSurface;
      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.translate(c, c);

      ctx.beginPath();
      ctx.arc(0, 0, 102, 0, Math.PI * 2);
      ctx.fillStyle = C.badgeWhite;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, 84, 0, Math.PI * 2);
      ctx.fillStyle = C.jacket;
      ctx.fill();

      ctx.strokeStyle = C.badgeWhite;
      ctx.fillStyle = C.badgeWhite;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
        ctx.lineTo(Math.cos(a) * 72, Math.sin(a) * 72);
        ctx.lineWidth = 6;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      left = new CanvasTexture(canvas);
      left.colorSpace = SRGBColorSpace;
      left.anisotropy = 4;
      left.needsUpdate = true;
    }

    // Right sleeve (viewer's right, side = +1): triangular/shield white emblem with circular inner crest
    let right: CanvasTexture | null = null;
    const rightSurface = createOffscreenCanvas(size, size, "right-sleeve-patch");
    if (rightSurface) {
      const { canvas, ctx } = rightSurface;
      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.translate(c, c);

      // Rounded triangle / shield outer border
      ctx.beginPath();
      ctx.moveTo(0, -104);
      ctx.lineTo(96, 84);
      ctx.quadraticCurveTo(0, 104, -96, 84);
      ctx.closePath();
      ctx.fillStyle = C.badgeWhite;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, -78);
      ctx.lineTo(74, 68);
      ctx.quadraticCurveTo(0, 84, -74, 68);
      ctx.closePath();
      ctx.fillStyle = C.jacket;
      ctx.fill();

      // Inner white ring & star dot
      ctx.strokeStyle = C.badgeWhite;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(0, 14, 34, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = C.badgeWhite;
      ctx.beginPath();
      ctx.arc(0, 14, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      right = new CanvasTexture(canvas);
      right.colorSpace = SRGBColorSpace;
      right.anisotropy = 4;
      right.needsUpdate = true;
    }

    return { left, right };
  }, []);

  useEffect(
    () => () => {
      textures.left?.dispose();
      textures.right?.dispose();
    },
    [textures],
  );
  return textures;
}

/**
 * Builds the extruded Boston / rounded-wayfarer glasses frame and matching inner lens
 * shape geometries (with outer corner end-piece lugs) matching the reference render.
 */
function useBostonGlassesGeometries(): {
  frameLeft: ExtrudeGeometry;
  frameRight: ExtrudeGeometry;
  lensLeft: ShapeGeometry;
  lensRight: ShapeGeometry;
} {
  const geometries = useMemo(() => {
    /**
     * Constructs one Boston/wayfarer frame silhouette.
     * `side = -1` (viewer's left) places the outer corner lug on `-X`;
     * `side = +1` (viewer's right) places the outer corner lug on `+X`.
     */
    const makeFrame = (side: -1 | 1) => {
      const s = side;
      const outer = new Shape();
      // Gently arched brow bar + outer corner lug + full rounded lower bowl
      outer.moveTo(s * -0.165, 0.085);
      outer.quadraticCurveTo(0, 0.165, s * 0.185, 0.115);
      // Outer end-piece lug extending slightly outward
      outer.lineTo(s * 0.215, 0.115);
      outer.quadraticCurveTo(s * 0.222, 0.085, s * 0.195, 0.068);
      // Outer rounded cheek curve down to full bottom bowl
      outer.bezierCurveTo(s * 0.205, -0.07, s * 0.125, -0.17, 0, -0.172);
      // Inner nose-side curve up to bridge
      outer.bezierCurveTo(s * -0.13, -0.17, s * -0.192, -0.055, s * -0.165, 0.085);

      const hole = new Path();
      hole.moveTo(s * -0.135, 0.068);
      hole.quadraticCurveTo(0, 0.135, s * 0.155, 0.085);
      hole.bezierCurveTo(s * 0.175, -0.045, s * 0.105, -0.142, 0, -0.144);
      hole.bezierCurveTo(s * -0.105, -0.142, s * -0.16, -0.04, s * -0.135, 0.068);
      outer.holes.push(hole);

      const frame = new ExtrudeGeometry(outer, {
        depth: 0.022,
        bevelEnabled: true,
        bevelThickness: 0.009,
        bevelSize: 0.007,
        bevelSegments: 4,
        curveSegments: 24,
      });
      frame.computeBoundingBox();
      const offsetX = frame.boundingBox ? -(frame.boundingBox.min.x + frame.boundingBox.max.x) / 2 : 0;
      const offsetY = frame.boundingBox ? -(frame.boundingBox.min.y + frame.boundingBox.max.y) / 2 : 0;
      const offsetZ = frame.boundingBox ? -(frame.boundingBox.min.z + frame.boundingBox.max.z) / 2 : 0;
      frame.translate(offsetX, offsetY, offsetZ);

      const lensShape = new Shape(hole.getPoints(28));
      const lens = new ShapeGeometry(lensShape);
      lens.translate(offsetX, offsetY, 0);
      return { frame, lens };
    };

    const left = makeFrame(-1);
    const right = makeFrame(1);
    return {
      frameLeft: left.frame,
      frameRight: right.frame,
      lensLeft: left.lens,
      lensRight: right.lens,
    };
  }, []);

  useEffect(
    () => () => {
      geometries.frameLeft.dispose();
      geometries.frameRight.dispose();
      geometries.lensLeft.dispose();
      geometries.lensRight.dispose();
    },
    [geometries],
  );
  return geometries;
}

/**
 * Builds the sculpted rounded-bottom chest pocket body and pointed pentagonal V-flap
 * geometries so both front pockets match the reference uniform's tailored clay look.
 */
function usePocketGeometries(): { body: ExtrudeGeometry; flap: ExtrudeGeometry } {
  const geometries = useMemo(() => {
    const bw = 0.095;
    const bh = 0.105;
    const r = 0.028;

    const bodyShape = new Shape();
    bodyShape.moveTo(-bw, bh);
    bodyShape.lineTo(bw, bh);
    bodyShape.lineTo(bw, -bh + r);
    bodyShape.quadraticCurveTo(bw, -bh, bw - r, -bh);
    bodyShape.lineTo(-bw + r, -bh);
    bodyShape.quadraticCurveTo(-bw, -bh, -bw, -bh + r);
    bodyShape.closePath();

    const body = new ExtrudeGeometry(bodyShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 3,
    });
    body.center();

    // Pointed pentagonal V-flap sitting across the top of the pocket
    const fw = 0.102;
    const flapShape = new Shape();
    flapShape.moveTo(-fw, 0.032);
    flapShape.lineTo(fw, 0.032);
    flapShape.lineTo(fw, -0.012);
    flapShape.lineTo(0, -0.045);
    flapShape.lineTo(-fw, -0.012);
    flapShape.closePath();

    const flap = new ExtrudeGeometry(flapShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 3,
    });
    flap.center();

    return { body, flap };
  }, []);

  useEffect(
    () => () => {
      geometries.body.dispose();
      geometries.flap.dispose();
    },
    [geometries],
  );
  return geometries;
}

/**
 * Sculpts a plump, soft-cheeked chibi face ellipsoid so the lower cheeks have
 * gentle rounded fullness matching the reference clay render.
 */
function useChibiFaceGeometry(): SphereGeometry {
  const geom = useMemo(() => {
    const g = new SphereGeometry(1, 48, 36);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i) * FACE.rx;
      let y = pos.getY(i) * FACE.ry;
      let z = pos.getZ(i) * FACE.rz;

      // Plump lower cheeks on the front face
      if (z > 0 && y < 0.05) {
        const cheekBoost = Math.exp(-Math.pow((y + 0.16) / 0.22, 2));
        x *= 1 + cheekBoost * 0.045;
      }
      // Gently softened chin base
      if (y < -0.28) {
        const t = Math.min(1, (-y - 0.28) / 0.22);
        y += t * 0.025;
      }

      pos.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    return g;
  }, []);

  useEffect(() => () => geom.dispose(), [geom]);
  return geom;
}

/* -------------------------------------------------------------------------- */
/*  Main PrimitiveAvatar Component                                            */
/* -------------------------------------------------------------------------- */

export default function PrimitiveAvatar({ reducedMotion, floorY }: { reducedMotion: boolean; floorY: number }) {
  const root = useRef<Group>(null);
  const head = useRef<Group>(null);
  const torso = useRef<Group>(null);
  const waveArm = useRef<Group>(null);
  const eyes = useRef<Group>(null);
  const shadow = useRef<Mesh>(null);

  const shirtMap = useShirtTexture();
  const sleevePatches = useSleevePatchTextures();
  const pocketGeoms = usePocketGeometries();
  const glassesGeoms = useBostonGlassesGeometries();
  const faceGeom = useChibiFaceGeometry();

  const { wave } = useCharacterRig({ root, head, torso, waveArm, eyes, shadow }, { reducedMotion, armRest: ARM_REST });
  const handlers = useInteraction(wave);

  return (
    <group>
      <BlobShadow shadowRef={shadow} floorY={floorY} radius={0.72} />

      <group ref={root} {...handlers}>
        <Legs />

        <group ref={torso}>
          <Jacket shirtMap={shirtMap} pocketGeoms={pocketGeoms} />
          <HijabDrape />
        </group>

        <group position={[-SHOULDER[0], SHOULDER[1], 0]} rotation={[0, 0, -ARM_REST]}>
          <Arm side={-1} patchMap={sleevePatches.left} />
        </group>
        <group ref={waveArm} position={[SHOULDER[0], SHOULDER[1], 0]} rotation={[0, 0, ARM_REST]}>
          <Arm side={1} patchMap={sleevePatches.right} />
        </group>

        <group ref={head} position={[0, HEAD_Y, 0]}>
          <HeadAndHijab />
          <Face eyesRef={eyes} faceGeom={faceGeom} />
          <Glasses geoms={glassesGeoms} />
        </group>
      </group>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  Sub-components                                                            */
/* -------------------------------------------------------------------------- */

function Legs() {
  return (
    <>
      {[-0.175, 0.175].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          {/* Straight neat black trousers */}
          <mesh position={[0, -0.72, 0]}>
            <cylinderGeometry args={[0.135, 0.132, 0.48, 24]} />
            <Fabric color={C.pants} />
          </mesh>
          {/* Soft rounded trouser ankle hem */}
          <mesh position={[0, -0.945, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.124, 0.014, 8, 24]} />
            <Fabric color={C.pants} />
          </mesh>
          {/* Plump satin dark espresso-brown shoes */}
          <mesh position={[0, -1.01, 0.045]} scale={[1.05, 0.58, 1.32]}>
            <sphereGeometry args={[0.155, 24, 16]} />
            <meshStandardMaterial color={C.shoes} roughness={0.34} metalness={0.05} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function Jacket({
  shirtMap,
  pocketGeoms,
}: {
  shirtMap: CanvasTexture | null;
  pocketGeoms: { body: ExtrudeGeometry; flap: ExtrudeGeometry };
}) {
  const midY = TORSO_BOTTOM + TORSO_HEIGHT / 2;

  return (
    <group>
      {/* A-line black PDH tunic body (rotated PI around Y so texture u=0.5 faces +Z front center) */}
      <mesh position={[0, midY, 0]} rotation={[0, Math.PI, 0]}>
        <cylinderGeometry args={[R_TOP, R_BOTTOM, TORSO_HEIGHT, 56]} />
        <meshStandardMaterial color="#ffffff" map={shirtMap ?? undefined} roughness={0.88} metalness={0} />
      </mesh>

      {/* Soft rounded tunic hem */}
      <mesh position={[0, TORSO_BOTTOM + 0.012, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[R_BOTTOM - 0.004, 0.025, 10, 48]} />
        <Fabric color={C.jacket} />
      </mesh>

      {/* Smooth rounded shoulder cap */}
      <mesh position={[0, 0.37, -0.02]} scale={[1.25, 0.48, 0.86]}>
        <sphereGeometry args={[0.42, 32, 20]} />
        <Fabric color={C.jacket} />
      </mesh>

      {/* Subtle black collar / epaulette tabs peeking at outer shoulders below hijab drape */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * 0.41, 0.43, 0.03]}
          rotation={[0.1, side * 0.18, -side * 0.48]}
        >
          <boxGeometry args={[0.14, 0.036, 0.12]} />
          <Fabric color={C.jacketPanel} />
        </mesh>
      ))}

      {/* 5 evenly spaced dark rimmed buttons down the center placket */}
      {[0.13, -0.015, -0.16, -0.305, -0.445].map((y) => {
        const p = onShirt(-0.008, y, 0.01);
        return (
          <group key={y} position={p.position} rotation={[p.rotation[0] + Math.PI / 2, p.rotation[1], 0]}>
            <mesh>
              <cylinderGeometry args={[0.022, 0.022, 0.012, 16]} />
              <meshStandardMaterial color={C.buttonRim} roughness={0.42} metalness={0.08} />
            </mesh>
            <mesh position={[0, 0.004, 0]}>
              <cylinderGeometry args={[0.015, 0.015, 0.008, 14]} />
              <meshStandardMaterial color={C.button} roughness={0.45} />
            </mesh>
          </group>
        );
      })}

      {/* Two tailored chest pockets with vertical center box-pleat, pointed V-flap & button */}
      {[-0.215, 0.215].map((x) => {
        const body = onShirt(x, -0.02, 0.008);
        const pleat = onShirt(x, -0.04, 0.018);
        const flap = onShirt(x, 0.075, 0.02);
        const btn = onShirt(x, 0.068, 0.032);
        return (
          <group key={x}>
            <mesh geometry={pocketGeoms.body} position={body.position} rotation={body.rotation}>
              <Fabric color={C.jacketPanel} />
            </mesh>
            {/* Vertical center box-pleat strip */}
            <mesh position={pleat.position} rotation={pleat.rotation}>
              <boxGeometry args={[0.032, 0.14, 0.008]} />
              <Fabric color={C.jacketSeam} />
            </mesh>
            {/* Pointed V-flap */}
            <mesh geometry={pocketGeoms.flap} position={flap.position} rotation={flap.rotation}>
              <Fabric color={C.jacketPanel} />
            </mesh>
            {/* Flap button */}
            <mesh position={btn.position} rotation={[btn.rotation[0] + Math.PI / 2, btn.rotation[1], 0]}>
              <cylinderGeometry args={[0.014, 0.014, 0.01, 14]} />
              <meshStandardMaterial color={C.buttonRim} roughness={0.4} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/**
 * Sculpted 3-layer black hijab scarf draping smoothly under the chin,
 * across the collarbones, and into a soft rounded V-point over the upper chest.
 */
function HijabDrape() {
  return (
    <group>
      {/* Back/shoulder cape volume */}
      <mesh position={[0, 0.54, -0.1]} scale={[0.98, 0.44, 0.88]}>
        <sphereGeometry args={[0.6, 48, 32]} />
        <Fabric color={C.hijab} />
      </mesh>
      {/* Layer 1: Snug upper chin/neck wrap */}
      <mesh position={[0, 0.56, 0.08]} rotation={[0.24, 0, 0]} scale={[1.08, 0.52, 0.92]}>
        <torusGeometry args={[0.36, 0.125, 16, 44]} />
        <Fabric color={C.hijab} />
      </mesh>
      {/* Layer 2: Sweeping diagonal mid-fold from left shoulder across to right collarbone */}
      <mesh position={[-0.02, 0.44, 0.24]} rotation={[0.28, 0.12, -0.24]} scale={[1.25, 0.42, 0.54]}>
        <capsuleGeometry args={[0.145, 0.36, 10, 24]} />
        <Fabric color={C.hijabFold} />
      </mesh>
      {/* Layer 3: Soft rounded-V lower front shawl drape resting over upper chest */}
      <mesh position={[0.02, 0.36, 0.22]} rotation={[0.18, 0.06, 0.08]} scale={[1.05, 0.72, 0.52]}>
        <sphereGeometry args={[0.36, 40, 28]} />
        <Fabric color={C.hijab} />
      </mesh>
      {/* Subtle lower diagonal fold accent */}
      <mesh position={[0.08, 0.33, 0.28]} rotation={[0.22, -0.18, 0.36]} scale={[1.1, 0.34, 0.42]}>
        <capsuleGeometry args={[0.11, 0.3, 8, 20]} />
        <Fabric color={C.hijab} />
      </mesh>
    </group>
  );
}

/**
 * Renders one black PDH arm with banded rolled cuff, distinct left/right white
 * sleeve emblem patch, and cute round clay mitten hand.
 */
function Arm({ side, patchMap }: { side: -1 | 1; patchMap: CanvasTexture | null }) {
  return (
    <>
      {/* Tapered black sleeve */}
      <mesh position={[0, -0.23, 0]}>
        <capsuleGeometry args={[0.125, 0.28, 8, 20]} />
        <Fabric color={C.jacket} />
      </mesh>
      {/* Banded cuff */}
      <mesh position={[0, -0.445, 0]}>
        <cylinderGeometry args={[0.138, 0.134, 0.095, 24]} />
        <Fabric color={C.jacketPanel} />
      </mesh>
      {/* Upper cuff seam ridge */}
      <mesh position={[0, -0.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.134, 0.01, 8, 24]} />
        <Fabric color={C.jacketSeam} />
      </mesh>

      {/* Outer upper sleeve white emblem patch (circular on left, triangular on right) */}
      {patchMap && (
        <mesh position={[side * 0.129, -0.145, 0.022]} rotation={[0, side * (Math.PI / 2 - 0.18), 0]}>
          <planeGeometry args={[0.13, 0.13]} />
          <meshStandardMaterial map={patchMap} transparent alphaTest={0.15} roughness={0.72} side={DoubleSide} />
        </mesh>
      )}

      {/* Plump round chibi hand */}
      <mesh position={[0, -0.585, 0.01]} scale={[1.02, 1.08, 0.96]}>
        <sphereGeometry args={[0.115, 24, 18]} />
        <Skin />
      </mesh>
    </>
  );
}

/**
 * Sculpted chibi black hijab hood with:
 * - Plush rounded dome wider than the shoulders
 * - Peaked outer forehead arch framing the face
 * - Visible matte-black inner under-cap (`ciput`) curving smoothly across the top forehead
 * - Soft vertical side-drape fold on the viewer's right
 */
function HeadAndHijab() {
  return (
    <>
      {/* Main plush hijab hood dome */}
      <mesh position={[0, 0.08, -0.14]} scale={[1.05, 1.11, 1.02]}>
        <sphereGeometry args={[0.72, 48, 36]} />
        <Fabric color={C.hijab} />
      </mesh>

      {/* Inner matte-black under-cap (ciput) band across upper forehead */}
      <mesh position={[0, 0.13, 0.25]} rotation={[-0.16, 0, 0]} scale={[1.01, 0.96, 0.85]}>
        <torusGeometry args={[0.455, 0.075, 14, 48, Math.PI]} />
        <Fabric color={C.hijabInner} />
      </mesh>

      {/* Left & right outer hijab cheek-to-forehead sweeps forming a soft peaked arch at top center */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * 0.34, 0.18, 0.28]}
          rotation={[0.08, side * 0.36, side * 0.44]}
          scale={[0.56, 1.18, 0.72]}
        >
          <capsuleGeometry args={[0.2, 0.42, 10, 24]} />
          <Fabric color={C.hijab} />
        </mesh>
      ))}

      {/* Lower side-cheek & chin-hugging hijab frame rim */}
      <mesh position={[0, -0.02, 0.27]} rotation={[0.04, 0, Math.PI * 0.94]} scale={[1.05, 1.02, 0.92]}>
        <torusGeometry args={[0.515, 0.088, 16, 48, Math.PI * 1.12]} />
        <Fabric color={C.hijab} />
      </mesh>

      {/* Soft vertical outer drape fold sweeping along viewer's right side of hijab */}
      <mesh position={[0.64, -0.02, 0.02]} rotation={[0.08, 0.22, 0.16]} scale={[0.42, 1.12, 0.65]}>
        <capsuleGeometry args={[0.16, 0.46, 8, 20]} />
        <Fabric color={C.hijabFold} />
      </mesh>
    </>
  );
}

function Face({ eyesRef, faceGeom }: { eyesRef: Ref<Group>; faceGeom: SphereGeometry }) {
  return (
    <>
      {/* Plump chibi sculpted face */}
      <mesh geometry={faceGeom} position={[0, -0.02, FACE.z]}>
        <Skin />
      </mesh>

      {/* Thick, soft dark-brown arched eyebrows sitting cleanly above the glasses brow bar */}
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          position={[s * 0.195, 0.185, faceZ(0.195, 0.205, 0.015)]}
          rotation={[0.04, s * 0.28, Math.PI / 2 + s * 0.14]}
        >
          <capsuleGeometry args={[0.028, 0.11, 6, 12]} />
          <meshStandardMaterial color={C.brow} roughness={0.78} />
        </mesh>
      ))}

      {/* Expressive glossy chibi eyes (blinks smoothly behind the Boston frames) */}
      <group ref={eyesRef} position={[0, -0.025, 0]}>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.195, 0, faceZ(0.195, -0.005, -0.004)]} rotation={[0, s * 0.24, 0]}>
            {/* Crisp white sclera (slightly larger so white crescent shows on outer-left/bottom) */}
            <mesh scale={[1.08, 1.16, 0.42]}>
              <sphereGeometry args={[0.092, 24, 18]} />
              <meshStandardMaterial color={C.sclera} roughness={0.3} />
            </mesh>
            {/* Warm chocolate-brown iris (slightly offset to reveal cute white crescent) */}
            <mesh position={[0.01, 0.004, 0.015]} scale={[1.0, 1.1, 0.44]}>
              <sphereGeometry args={[0.072, 24, 18]} />
              <meshStandardMaterial color={C.iris} roughness={0.22} />
            </mesh>
            {/* Deep dark pupil */}
            <mesh position={[0.01, 0.004, 0.026]} scale={[0.92, 1.0, 0.4]}>
              <sphereGeometry args={[0.04, 16, 12]} />
              <meshBasicMaterial color={C.pupil} />
            </mesh>
            {/* Primary upper-left (~10:30 o'clock) bright white catchlight matching reference */}
            <mesh position={[-0.018, 0.028, 0.038]}>
              <sphereGeometry args={[0.019, 12, 10]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            {/* Secondary tiny lower-right gloss highlight */}
            <mesh position={[0.026, -0.024, 0.036]}>
              <sphereGeometry args={[0.008, 8, 8]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            {/* Soft dark upper eyelid/lash contour */}
            <mesh position={[0, 0.018, 0.022]} rotation={[0.08, 0, 0]} scale={[1.12, 0.92, 0.65]}>
              <torusGeometry args={[0.092, 0.012, 8, 24, Math.PI]} />
              <meshStandardMaterial color={C.lash} roughness={0.6} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Cute round 3D peach-tan button nose */}
      <mesh position={[0, -0.125, faceZ(0, -0.105, 0.022)]} scale={[1.05, 0.92, 0.85]}>
        <sphereGeometry args={[0.06, 22, 16]} />
        <Skin color={C.nose} />
      </mesh>

      {/* Soft warm coral-pink cheek blush right below the outer lower rims */}
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          position={[s * 0.345, -0.145, faceZ(0.345, -0.125, 0.006)]}
          rotation={[0, s * 0.62, 0]}
          scale={[1.12, 0.72, 0.25]}
        >
          <sphereGeometry args={[0.088, 18, 12]} />
          <meshBasicMaterial color={C.cheek} transparent opacity={0.42} depthWrite={false} />
        </mesh>
      ))}

      {/* Warm terracotta-rose gentle smile with soft lower lip shadow cushion */}
      <group position={[0, -0.255, faceZ(0, -0.235, 0.008)]}>
        <mesh position={[0, 0.145, 0]} rotation={[0.12, 0, -Math.PI / 2 - 0.56]}>
          <torusGeometry args={[0.155, 0.0125, 10, 32, 1.12]} />
          <meshStandardMaterial color={C.lip} roughness={0.55} />
        </mesh>
        {/* Subtle warm lower lip shadow */}
        <mesh position={[0, -0.028, -0.004]} scale={[1.3, 0.42, 0.45]}>
          <sphereGeometry args={[0.048, 14, 10]} />
          <Skin color={C.lipShadow} />
        </mesh>
      </group>
    </>
  );
}

/**
 * Chunky dark espresso-brown Boston / rounded-wayfarer frames with outer corner lugs,
 * curved keyhole bridge, temple arms tucking into the hijab, and faint glassy lenses.
 */
function Glasses({
  geoms,
}: {
  geoms: {
    frameLeft: ExtrudeGeometry;
    frameRight: ExtrudeGeometry;
    lensLeft: ShapeGeometry;
    lensRight: ShapeGeometry;
  };
}) {
  const z = faceZ(0.22, -0.01, 0.072);

  return (
    <group position={[0, -0.025, 0]}>
      {/* Viewer's left frame (-X) */}
      <group position={[-0.225, 0, z]} rotation={[0, -0.14, 0]}>
        <mesh geometry={geoms.frameLeft}>
          <meshStandardMaterial color={C.frame} roughness={0.32} metalness={0.08} />
        </mesh>
        <mesh geometry={geoms.lensLeft}>
          <meshPhysicalMaterial
            color="#fff9ef"
            transparent
            opacity={0.11}
            roughness={0.06}
            clearcoat={0.9}
            side={DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[-0.205, 0.085, -0.175]}>
          <boxGeometry args={[0.018, 0.022, 0.35]} />
          <meshStandardMaterial color={C.frame} roughness={0.32} metalness={0.08} />
        </mesh>
      </group>

      {/* Viewer's right frame (+X) */}
      <group position={[0.225, 0, z]} rotation={[0, 0.14, 0]}>
        <mesh geometry={geoms.frameRight}>
          <meshStandardMaterial color={C.frame} roughness={0.32} metalness={0.08} />
        </mesh>
        <mesh geometry={geoms.lensRight}>
          <meshPhysicalMaterial
            color="#fff9ef"
            transparent
            opacity={0.11}
            roughness={0.06}
            clearcoat={0.9}
            side={DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0.205, 0.085, -0.175]}>
          <boxGeometry args={[0.018, 0.022, 0.35]} />
          <meshStandardMaterial color={C.frame} roughness={0.32} metalness={0.08} />
        </mesh>
      </group>

      {/* Curved keyhole nose bridge */}
      <mesh position={[0, 0.032, z + 0.012]}>
        <torusGeometry args={[0.056, 0.016, 10, 20, Math.PI]} />
        <meshStandardMaterial color={C.frame} roughness={0.32} metalness={0.08} />
      </mesh>
    </group>
  );
}
