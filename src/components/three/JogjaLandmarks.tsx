"use client";

import { useEffect, useMemo, type ReactNode } from "react";
import * as THREE from "three";
import type { LandmarkId } from "@/components/playground/landmarks";

/*
 * Low-poly miniatures of real Yogyakarta places for the Monopoly board.
 * Every model stands on y = 0 with its front facing +z; callers rotate it into place.
 * - GameSpotModel: sits on the pedestal of each of the 5 mini-game properties (~1.4 x 1.2 footprint).
 * - PlaceModel: sits on the outer rim of the board behind each stop/corner tile (depth <= ~1.1).
 */

/* ----------------------------- shared helpers ----------------------------- */

function Mat({ color, ...rest }: { color: string } & Partial<THREE.MeshStandardMaterialParameters>) {
  return <meshStandardMaterial color={color} roughness={0.72} {...rest} />;
}

/** Hip roof (square pyramid) stretched to w x d, height h, base at y = 0. */
function HipRoof({ w, d, h, color, position }: { w: number; d: number; h: number; color: string; position?: [number, number, number] }) {
  return (
    <group position={position} scale={[w, h, d]}>
      <mesh position={[0, 0.5, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[Math.SQRT1_2, 1, 4]} />
        <Mat color={color} flatShading />
      </mesh>
    </group>
  );
}

/** Truncated hip roof: bottom w x d narrowing to `top` fraction, height h, base at y = 0. */
function FrustumRoof({ w, d, h, top, color, position }: { w: number; d: number; h: number; top: number; color: string; position?: [number, number, number] }) {
  return (
    <group position={position} scale={[w, h, d]}>
      <mesh position={[0, 0.5, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <cylinderGeometry args={[Math.SQRT1_2 * top, Math.SQRT1_2, 1, 4]} />
        <Mat color={color} flatShading />
      </mesh>
    </group>
  );
}

/** Gable roof (triangular prism) running along x: length len, depth d, height h, base at y = 0. */
function GableRoof({ len, d, h, color, position }: { len: number; d: number; h: number; color: string; position?: [number, number, number] }) {
  return (
    <group position={position} scale={[len, h / 1.5, d / Math.sqrt(3)]}>
      <mesh position={[0, 0.5, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[1, 1, 1, 3, 1, false, Math.PI / 2]} />
        <Mat color={color} flatShading />
      </mesh>
    </group>
  );
}

function useCanvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, key: string) {
  const texture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    draw(ctx);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
    // `key` captures everything `draw` depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => () => texture?.dispose(), [texture]);
  return texture;
}

/** Flat sign panel with centered text, sized w x h world units. */
function Label({
  text,
  w,
  h,
  bg,
  fg,
  border,
  position,
  rotation,
}: {
  text: string;
  w: number;
  h: number;
  bg: string;
  fg: string;
  border?: string;
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const cw = 512;
  const ch = Math.max(32, Math.round((cw * h) / w));
  const tex = useCanvasTexture(
    cw,
    ch,
    (ctx) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cw, ch);
      if (border) {
        ctx.strokeStyle = border;
        ctx.lineWidth = Math.max(4, ch * 0.08);
        ctx.strokeRect(ctx.lineWidth / 2 + 4, ctx.lineWidth / 2 + 4, cw - ctx.lineWidth - 8, ch - ctx.lineWidth - 8);
      }
      ctx.fillStyle = fg;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      let size = Math.round(ch * 0.56);
      ctx.font = `800 ${size}px "Plus Jakarta Sans", "Segoe UI", sans-serif`;
      while (ctx.measureText(text).width > cw * 0.88 && size > 10) {
        size -= 2;
        ctx.font = `800 ${size}px "Plus Jakarta Sans", "Segoe UI", sans-serif`;
      }
      ctx.fillText(text, cw / 2, ch / 2 + size * 0.04);
    },
    `${text}|${bg}|${fg}|${border}|${ch}`,
  );
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[w, h]} />
      {tex ? <meshStandardMaterial map={tex} roughness={0.6} /> : <Mat color={bg} />}
    </mesh>
  );
}

/** Procedural kawung batik cloth: sogan brown ground, cream four-petal motifs, indigo centers. */
function useBatikTexture() {
  return useCanvasTexture(
    256,
    192,
    (ctx) => {
      ctx.fillStyle = "#6b3f22";
      ctx.fillRect(0, 0, 256, 192);
      const step = 32;
      for (let y = 0; y <= 192; y += step) {
        for (let x = 0; x <= 256; x += step) {
          for (const [dx, dy, rot] of [
            [0, -8, 0],
            [0, 8, 0],
            [-8, 0, Math.PI / 2],
            [8, 0, Math.PI / 2],
          ] as const) {
            ctx.beginPath();
            ctx.ellipse(x + dx, y + dy, 5, 9, rot, 0, Math.PI * 2);
            ctx.fillStyle = "#f1dfb8";
            ctx.fill();
            ctx.strokeStyle = "#2b1a10";
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(x, y, 2.6, 0, Math.PI * 2);
          ctx.fillStyle = "#1e3a6b";
          ctx.fill();
        }
      }
      // Border stripes (pinggiran)
      ctx.fillStyle = "#2b1a10";
      ctx.fillRect(0, 0, 256, 8);
      ctx.fillRect(0, 184, 256, 8);
      ctx.fillStyle = "#c9a24a";
      ctx.fillRect(0, 9, 256, 3);
      ctx.fillRect(0, 180, 256, 3);
    },
    "kawung",
  );
}

/** Arched window/door: dark recess with a rounded head, on a wall facing +z. */
function Arch({ x, y, w, h, z, color = "#2c3440" }: { x: number; y: number; w: number; h: number; z: number; color?: string }) {
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, -w * 0.25, 0]}>
        <planeGeometry args={[w, h - w * 0.5]} />
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
      <mesh position={[0, h / 2 - w * 0.5, 0]}>
        <circleGeometry args={[w / 2, 12, 0, Math.PI]} />
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
    </group>
  );
}

function LampPost({ x, z, h = 1 }: { x: number; z: number; h?: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, h / 2, 0]}>
        <cylinderGeometry args={[0.025, 0.04, h, 6]} />
        <Mat color="#1f2326" metalness={0.4} />
      </mesh>
      <mesh position={[0, h + 0.06, 0]}>
        <sphereGeometry args={[0.07, 10, 8]} />
        <meshStandardMaterial color="#fff6d6" emissive="#ffd98a" emissiveIntensity={1.1} />
      </mesh>
    </group>
  );
}

/* ------------------------------ game spots -------------------------------- */

/** Jl. Malioboro: the green street-name sign in front of a colonial shophouse. */
function MalioboroModel() {
  return (
    <group>
      {/* Two-storey shophouse (ruko) */}
      <mesh position={[0, 0.42, -0.32]} castShadow>
        <boxGeometry args={[1.3, 0.84, 0.42]} />
        <Mat color="#f3e3c3" />
      </mesh>
      <HipRoof w={1.42} d={0.56} h={0.3} color="#b5502f" position={[0, 0.84, -0.32]} />
      {[-0.4, 0, 0.4].map((x) => (
        <group key={x}>
          <Arch x={x} y={0.2} w={0.22} h={0.36} z={-0.105} />
          <Arch x={x} y={0.62} w={0.18} h={0.24} z={-0.105} color="#3d4a52" />
        </group>
      ))}
      {/* Striped shop awning */}
      {[-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].map((x, i) => (
        <mesh key={x} position={[x, 0.42, -0.02]} rotation={[0.45, 0, 0]}>
          <boxGeometry args={[0.2, 0.02, 0.2]} />
          <Mat color={i % 2 ? "#f7f1e4" : "#2f7d57"} />
        </mesh>
      ))}
      {/* Green street sign on two posts */}
      {[-0.55, 0.55].map((x) => (
        <mesh key={x} position={[x, 0.72, 0.32]} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 1.44, 8]} />
          <Mat color="#1d3b2c" metalness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 1.24, 0.32]} castShadow>
        <boxGeometry args={[1.26, 0.36, 0.04]} />
        <Mat color="#1f6b45" />
      </mesh>
      <Label text="Jl. MALIOBORO" w={1.18} h={0.28} bg="#1f6b45" fg="#ffffff" border="#f7f1e4" position={[0, 1.24, 0.342]} />
      <Label text="Jl. MALIOBORO" w={1.18} h={0.28} bg="#1f6b45" fg="#ffffff" border="#f7f1e4" position={[0, 1.24, 0.298]} rotation={[0, Math.PI, 0]} />
    </group>
  );
}

/** Keraton Yogyakarta: a royal joglo pavilion with green-and-gold columns and a tall brunjung roof. */
function KeratonModel() {
  const cols: [number, number, number][] = [
    [-0.26, -0.22, 0.06],
    [0.26, -0.22, 0.06],
    [-0.26, 0.22, 0.06],
    [0.26, 0.22, 0.06],
    [-0.58, -0.46, 0.045],
    [0, -0.46, 0.045],
    [0.58, -0.46, 0.045],
    [-0.58, 0.46, 0.045],
    [0, 0.46, 0.045],
    [0.58, 0.46, 0.045],
  ];
  return (
    <group>
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.42, 0.12, 1.18]} />
        <Mat color="#d9cfbd" />
      </mesh>
      <mesh position={[0, 0.15, 0]} receiveShadow>
        <boxGeometry args={[1.3, 0.06, 1.06]} />
        <Mat color="#ece4d3" />
      </mesh>
      {cols.map(([x, z, r], i) => (
        <group key={i} position={[x, 0.18, z]}>
          <mesh position={[0, 0.3, 0]} castShadow>
            <cylinderGeometry args={[r, r, 0.6, 8]} />
            <Mat color="#1f5a3a" />
          </mesh>
          <mesh position={[0, 0.03, 0]}>
            <cylinderGeometry args={[r * 1.6, r * 1.8, 0.06, 8]} />
            <Mat color="#d8b04a" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.58, 0]}>
            <cylinderGeometry args={[r * 1.5, r * 1.1, 0.06, 8]} />
            <Mat color="#d8b04a" metalness={0.5} roughness={0.4} />
          </mesh>
        </group>
      ))}
      {/* Lower roof (penanggap) */}
      <FrustumRoof w={1.6} d={1.34} h={0.26} top={0.5} color="#3b3f3a" position={[0, 0.78, 0]} />
      <mesh position={[0, 1.05, 0]}>
        <boxGeometry args={[0.82, 0.04, 0.69]} />
        <Mat color="#d8b04a" metalness={0.5} roughness={0.4} />
      </mesh>
      {/* Steep upper roof (brunjung) and golden mustaka */}
      <HipRoof w={0.8} d={0.66} h={0.56} color="#2f3330" position={[0, 1.07, 0]} />
      <mesh position={[0, 1.68, 0]}>
        <coneGeometry args={[0.05, 0.16, 8]} />
        <Mat color="#e9c35a" metalness={0.6} roughness={0.3} />
      </mesh>
    </group>
  );
}

/** UGM Bulaksumur: the white Balairung with its column portico and wide front steps. */
function UgmModel() {
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, 0.03 + i * 0.06, 0.42 - i * 0.07]} receiveShadow>
          <boxGeometry args={[1.0 - i * 0.08, 0.06, 0.2]} />
          <Mat color="#e2ddd2" />
        </mesh>
      ))}
      <mesh position={[0, 0.12, -0.05]} receiveShadow>
        <boxGeometry args={[1.42, 0.24, 0.9]} />
        <Mat color="#e8e3d8" />
      </mesh>
      {/* Main hall */}
      <mesh position={[0, 0.6, -0.25]} castShadow>
        <boxGeometry args={[1.36, 0.72, 0.5]} />
        <Mat color="#fbfaf6" />
      </mesh>
      {[-0.5, -0.25, 0.25, 0.5].map((x) => (
        <mesh key={x} position={[x, 0.62, 0.002]}>
          <planeGeometry args={[0.12, 0.42]} />
          <meshStandardMaterial color="#3e4c5a" roughness={0.4} />
        </mesh>
      ))}
      {/* Portico of tall columns */}
      {[-0.55, -0.33, -0.11, 0.11, 0.33, 0.55].map((x) => (
        <mesh key={x} position={[x, 0.58, 0.24]} castShadow>
          <boxGeometry args={[0.07, 0.68, 0.07]} />
          <Mat color="#ffffff" />
        </mesh>
      ))}
      <mesh position={[0, 0.97, 0.05]} castShadow>
        <boxGeometry args={[1.48, 0.1, 0.62]} />
        <Mat color="#f3f0e8" />
      </mesh>
      <Label text="UGM" w={0.44} h={0.08} bg="#f3f0e8" fg="#1d3557" position={[0, 0.97, 0.362]} />
      <FrustumRoof w={1.5} d={0.66} h={0.18} top={0.6} color="#6b5a4a" position={[0, 1.02, 0.02]} />
      {/* Gold emblem disc above the entrance */}
      <mesh position={[0, 1.27, -0.02]} rotation={[0, 0, 0]}>
        <cylinderGeometry args={[0.1, 0.1, 0.03, 20]} />
        <Mat color="#e5b53c" metalness={0.55} roughness={0.35} />
      </mesh>
    </group>
  );
}

/** Museum Batik: a limasan house with a kawung batik cloth hung out to dry in front. */
function MuseumBatikModel() {
  const batik = useBatikTexture();
  return (
    <group>
      <mesh position={[0, 0.05, -0.15]} receiveShadow>
        <boxGeometry args={[1.3, 0.1, 0.8]} />
        <Mat color="#d9cfbd" />
      </mesh>
      <mesh position={[0, 0.36, -0.25]} castShadow>
        <boxGeometry args={[1.06, 0.52, 0.56]} />
        <Mat color="#f1e4cc" />
      </mesh>
      {[-0.53, 0.53].map((x) => (
        <mesh key={x} position={[x, 0.36, 0.03]}>
          <boxGeometry args={[0.05, 0.52, 0.05]} />
          <Mat color="#6e4226" />
        </mesh>
      ))}
      <mesh position={[0, 0.3, 0.032]}>
        <planeGeometry args={[0.24, 0.4]} />
        <Mat color="#6e4226" />
      </mesh>
      <HipRoof w={1.34} d={0.86} h={0.42} color="#a8472c" position={[0, 0.62, -0.25]} />
      {/* Wooden drying rack with batik cloth */}
      {[-0.5, 0.5].map((x) => (
        <mesh key={x} position={[x, 0.42, 0.38]} castShadow>
          <cylinderGeometry args={[0.025, 0.03, 0.84, 6]} />
          <Mat color="#7a4b2a" />
        </mesh>
      ))}
      <mesh position={[0, 0.83, 0.38]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.02, 0.02, 1.08, 6]} />
        <Mat color="#7a4b2a" />
      </mesh>
      <mesh position={[0, 0.52, 0.38]} castShadow>
        <planeGeometry args={[0.92, 0.6]} />
        {batik ? (
          <meshStandardMaterial map={batik} side={THREE.DoubleSide} roughness={0.8} />
        ) : (
          <Mat color="#6b3f22" side={THREE.DoubleSide} />
        )}
      </mesh>
    </group>
  );
}

/** Kantor Pos Besar: the white colonial post office with orange trim and a post box out front. */
function KantorPosModel() {
  return (
    <group>
      <mesh position={[0, 0.42, -0.2]} castShadow>
        <boxGeometry args={[1.34, 0.84, 0.56]} />
        <Mat color="#f7f4ec" />
      </mesh>
      <mesh position={[0, 0.86, -0.2]}>
        <boxGeometry args={[1.4, 0.06, 0.62]} />
        <Mat color="#ef7d1a" />
      </mesh>
      <mesh position={[0, 0.45, -0.2]}>
        <boxGeometry args={[1.36, 0.04, 0.58]} />
        <Mat color="#ef7d1a" />
      </mesh>
      {[-0.52, -0.34, 0.34, 0.52].map((x) => (
        <group key={x}>
          <Arch x={x} y={0.22} w={0.12} h={0.26} z={0.082} />
          <Arch x={x} y={0.65} w={0.12} h={0.24} z={0.082} />
        </group>
      ))}
      {/* Taller central entrance block */}
      <mesh position={[0, 0.56, -0.12]} castShadow>
        <boxGeometry args={[0.5, 1.12, 0.6]} />
        <Mat color="#fbf9f3" />
      </mesh>
      <mesh position={[0, 1.14, -0.12]}>
        <boxGeometry args={[0.56, 0.06, 0.64]} />
        <Mat color="#ef7d1a" />
      </mesh>
      <GableRoof len={0.56} d={0.18} h={0.14} color="#fbf9f3" position={[0, 1.17, 0.12]} />
      <Arch x={0} y={0.24} w={0.22} h={0.42} z={0.182} />
      <Label text="KANTOR POS" w={0.44} h={0.1} bg="#ef7d1a" fg="#ffffff" position={[0, 0.9, 0.183]} />
      {/* Orange post box */}
      <group position={[0.5, 0, 0.36]}>
        <mesh position={[0, 0.15, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.3, 6]} />
          <Mat color="#3a3a3a" />
        </mesh>
        <mesh position={[0, 0.42, 0]} castShadow>
          <boxGeometry args={[0.24, 0.26, 0.18]} />
          <Mat color="#f28c28" />
        </mesh>
        <mesh position={[0, 0.55, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.09, 0.09, 0.24, 12, 1, false, 0, Math.PI]} />
          <Mat color="#f28c28" side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.47, 0.091]}>
          <planeGeometry args={[0.14, 0.025]} />
          <meshBasicMaterial color="#2b1a10" />
        </mesh>
      </group>
    </group>
  );
}

export function GameSpotModel({ id }: { id: LandmarkId }) {
  switch (id) {
    case "projects":
      return <MalioboroModel />;
    case "awards":
      return <KeratonModel />;
    case "tech":
      return <UgmModel />;
    case "design":
      return <MuseumBatikModel />;
    case "contact":
      return <KantorPosModel />;
  }
}

/* --------------------------- rim place models ----------------------------- */

/** Titik Nol Kilometer: round plaza, a "0 KM" marker stone and vintage lamp posts. */
function TitikNolModel() {
  return (
    <group>
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <cylinderGeometry args={[0.56, 0.56, 0.04, 28]} />
        <Mat color="#bdb6a8" />
      </mesh>
      <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.3, 0.36, 28]} />
        <Mat color="#8f877a" />
      </mesh>
      <mesh position={[0, 0.25, 0]} castShadow>
        <boxGeometry args={[0.26, 0.42, 0.14]} />
        <Mat color="#ffffff" />
      </mesh>
      <mesh position={[0, 0.46, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.13, 0.13, 0.14, 16, 1, false, -Math.PI / 2, Math.PI]} />
        <Mat color="#d63a2f" side={THREE.DoubleSide} />
      </mesh>
      <Label text="0 KM" w={0.2} h={0.1} bg="#ffffff" fg="#1f1b18" position={[0, 0.3, 0.071]} />
      <LampPost x={-0.6} z={0} h={0.95} />
      <LampPost x={0.6} z={0} h={0.95} />
    </group>
  );
}

/** Stasiun Tugu: the long white colonial station with its central entrance, clock and name board. */
function StasiunTuguModel() {
  return (
    <group>
      <mesh position={[0, 0.3, -0.05]} castShadow>
        <boxGeometry args={[2.7, 0.6, 0.66]} />
        <Mat color="#f2efe6" />
      </mesh>
      <HipRoof w={2.82} d={0.78} h={0.26} color="#5b6b66" position={[0, 0.6, -0.05]} />
      {[-1.15, -0.9, -0.65, 0.65, 0.9, 1.15].map((x) => (
        <Arch key={x} x={x} y={0.3} w={0.14} h={0.36} z={0.282} color="#355c7d" />
      ))}
      {/* Central entrance block with stepped parapet */}
      <mesh position={[0, 0.45, 0.04]} castShadow>
        <boxGeometry args={[0.9, 0.9, 0.7]} />
        <Mat color="#faf8f2" />
      </mesh>
      <mesh position={[0, 0.95, 0.04]}>
        <boxGeometry args={[0.6, 0.1, 0.7]} />
        <Mat color="#faf8f2" />
      </mesh>
      <mesh position={[0, 1.05, 0.04]}>
        <boxGeometry args={[0.3, 0.1, 0.7]} />
        <Mat color="#faf8f2" />
      </mesh>
      <mesh position={[0, 0.94, 0.395]}>
        <circleGeometry args={[0.07, 20]} />
        <meshStandardMaterial color="#ffffff" emissive="#fff3cf" emissiveIntensity={0.4} />
      </mesh>
      <mesh position={[0, 0.94, 0.392]}>
        <ringGeometry args={[0.07, 0.09, 20]} />
        <Mat color="#2d3436" />
      </mesh>
      <Label text="YOGYAKARTA" w={0.72} h={0.12} bg="#1e3a8a" fg="#ffffff" position={[0, 0.74, 0.392]} />
      {[-0.22, 0, 0.22].map((x) => (
        <Arch key={x} x={x} y={0.27} w={0.16} h={0.42} z={0.392} color="#355c7d" />
      ))}
    </group>
  );
}

/** Angkringan Kopi Joss: a wooden street cart with an orange tarp, kettles on charcoal and benches. */
function KopiJossModel() {
  return (
    <group>
      {/* Cart */}
      <mesh position={[0, 0.34, -0.1]} castShadow>
        <boxGeometry args={[0.9, 0.34, 0.46]} />
        <Mat color="#8a5a36" />
      </mesh>
      {[-0.3, 0.3].map((x) => (
        <mesh key={x} position={[x, 0.13, -0.36]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.13, 0.13, 0.04, 14]} />
          <Mat color="#3b2a1e" />
        </mesh>
      ))}
      {[
        [-0.42, 0.12],
        [0.42, 0.12],
        [-0.42, -0.32],
        [0.42, -0.32],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.68, z - 0.0]}>
          <cylinderGeometry args={[0.015, 0.015, 0.7, 5]} />
          <Mat color="#5a3b22" />
        </mesh>
      ))}
      <mesh position={[0, 1.04, -0.1]} rotation={[-0.12, 0, 0]} castShadow>
        <boxGeometry args={[1.08, 0.03, 0.66]} />
        <Mat color="#e2632a" />
      </mesh>
      {/* Charcoal glow and three kettles */}
      <mesh position={[0.28, 0.52, -0.1]}>
        <boxGeometry args={[0.22, 0.03, 0.2]} />
        <meshStandardMaterial color="#ff7a2e" emissive="#ff5a1f" emissiveIntensity={1.4} />
      </mesh>
      {[0.18, 0.34, -0.25].map((x, i) => (
        <group key={i} position={[x, 0.6, -0.1 + (i === 1 ? 0.06 : -0.04)]}>
          <mesh>
            <cylinderGeometry args={[0.05, 0.06, 0.1, 10]} />
            <Mat color="#b8bcc2" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0.07, 0.02, 0]} rotation={[0, 0, -0.9]}>
            <cylinderGeometry args={[0.008, 0.012, 0.08, 5]} />
            <Mat color="#b8bcc2" metalness={0.6} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.9, 0.12]}>
        <sphereGeometry args={[0.04, 8, 6]} />
        <meshStandardMaterial color="#fff1b8" emissive="#ffc94a" emissiveIntensity={1.6} />
      </mesh>
      <Label text="KOPI JOSS" w={0.5} h={0.11} bg="#f7f1e4" fg="#7a3b16" position={[0, 0.36, 0.132]} />
      {/* Benches */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.68, 0, -0.05]} rotation={[0, Math.PI / 2, 0]}>
          <mesh position={[0, 0.18, 0]}>
            <boxGeometry args={[0.6, 0.04, 0.16]} />
            <Mat color="#9b6a40" />
          </mesh>
          {[-0.25, 0.25].map((x) => (
            <mesh key={x} position={[x, 0.08, 0]}>
              <boxGeometry args={[0.04, 0.16, 0.12]} />
              <Mat color="#6e4226" />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/** Alun-Alun Kidul: the fenced twin banyan trees (beringin kembar) and a glowing pedal car. */
function AlunAlunKidulModel() {
  return (
    <group>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1.5, 0.9]} />
        <Mat color="#d9c89a" />
      </mesh>
      {[-0.42, 0.42].map((x) => (
        <group key={x} position={[x, 0, -0.08]}>
          <mesh position={[0, 0.25, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.08, 0.5, 7]} />
            <Mat color="#6b4a2f" />
          </mesh>
          <mesh position={[0, 0.66, 0]} scale={[1, 0.72, 1]} castShadow>
            <sphereGeometry args={[0.34, 10, 8]} />
            <Mat color="#2f6b33" flatShading />
          </mesh>
          <mesh position={[0.1, 0.84, 0.06]} scale={[1, 0.7, 1]}>
            <sphereGeometry args={[0.2, 8, 6]} />
            <Mat color="#3b7d3c" flatShading />
          </mesh>
          {/* Low square fence around each tree */}
          {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((ry) => (
            <mesh key={ry} position={[Math.sin(ry) * 0.2, 0.05, Math.cos(ry) * 0.2]} rotation={[0, ry, 0]}>
              <boxGeometry args={[0.42, 0.08, 0.02]} />
              <Mat color="#f4f1ea" />
            </mesh>
          ))}
        </group>
      ))}
      {/* Pedal car (odong-odong) with fairy lights */}
      <group position={[0, 0, 0.3]}>
        <mesh position={[0, 0.1, 0]} castShadow>
          <boxGeometry args={[0.34, 0.12, 0.2]} />
          <Mat color="#e84a7f" />
        </mesh>
        <mesh position={[0, 0.26, 0]}>
          <boxGeometry args={[0.34, 0.02, 0.2]} />
          <meshStandardMaterial color="#7ee0ff" emissive="#4cc9f0" emissiveIntensity={1.4} />
        </mesh>
        {[-0.15, 0.15].map((x) => (
          <mesh key={x} position={[x, 0.18, 0]}>
            <boxGeometry args={[0.015, 0.16, 0.015]} />
            <Mat color="#333" />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Taman Sari: the Umbul Pasiraman pool with giant flower pots, a carved gateway and a tower. */
function TamanSariModel() {
  return (
    <group>
      <mesh position={[-0.35, 0.05, 0.12]} receiveShadow>
        <boxGeometry args={[1.5, 0.1, 0.62]} />
        <Mat color="#d8c6a3" />
      </mesh>
      <mesh position={[-0.35, 0.102, 0.12]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.36, 0.48]} />
        <meshStandardMaterial color="#4fb3d9" emissive="#1d7fa8" emissiveIntensity={0.25} roughness={0.15} metalness={0.2} />
      </mesh>
      {[
        [-1.06, 0.4],
        [0.36, 0.4],
        [-1.06, -0.16],
        [0.36, -0.16],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0.1, z]}>
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.07, 0.05, 0.16, 10]} />
            <Mat color="#cbb58f" />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <sphereGeometry args={[0.07, 8, 6]} />
            <Mat color="#3f8f3a" />
          </mesh>
        </group>
      ))}
      {/* Back tower */}
      <mesh position={[-0.35, 0.36, -0.3]} castShadow>
        <boxGeometry args={[0.46, 0.62, 0.3]} />
        <Mat color="#e3d3b0" />
      </mesh>
      <Arch x={-0.35} y={0.36} w={0.12} h={0.24} z={-0.148} />
      <HipRoof w={0.56} d={0.4} h={0.3} color="#4a4038" position={[-0.35, 0.67, -0.3]} />
      {/* Carved gateway (gapura) */}
      <group position={[0.85, 0, 0]}>
        <mesh position={[0, 0.36, 0]} castShadow>
          <boxGeometry args={[0.72, 0.72, 0.46]} />
          <Mat color="#e6d6b4" />
        </mesh>
        <Arch x={0} y={0.24} w={0.24} h={0.42} z={0.232} color="#3a3328" />
        {[0.82, 0.94, 1.04].map((y, i) => (
          <mesh key={y} position={[0, y, 0]} castShadow>
            <boxGeometry args={[0.6 - i * 0.16, 0.12, 0.38 - i * 0.08]} />
            <Mat color={i === 1 ? "#d8c39c" : "#e6d6b4"} />
          </mesh>
        ))}
        {[-0.26, 0.26].map((x) => (
          <mesh key={x} position={[x, 0.55, 0.235]}>
            <circleGeometry args={[0.07, 10]} />
            <Mat color="#c9a46a" />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Pasar Kranggan: a traditional market hall with a raised clerestory roof and parasol stalls. */
function PasarKrangganModel() {
  return (
    <group>
      <mesh position={[0, 0.27, -0.15]} castShadow>
        <boxGeometry args={[2.0, 0.54, 0.6]} />
        <Mat color="#efe9dc" />
      </mesh>
      <mesh position={[0, 0.5, -0.15]}>
        <boxGeometry args={[2.04, 0.06, 0.64]} />
        <Mat color="#2f7d57" />
      </mesh>
      <GableRoof len={2.1} d={0.78} h={0.24} color="#8d9aa3" position={[0, 0.53, -0.15]} />
      <GableRoof len={1.2} d={0.42} h={0.16} color="#7b8891" position={[0, 0.72, -0.15]} />
      {[-0.75, -0.45, 0.45, 0.75].map((x) => (
        <mesh key={x} position={[x, 0.22, 0.152]}>
          <planeGeometry args={[0.2, 0.3]} />
          <meshStandardMaterial color="#3b3026" roughness={0.6} />
        </mesh>
      ))}
      <Label text="PASAR KRANGGAN" w={0.8} h={0.13} bg="#2f7d57" fg="#ffffff" position={[0, 0.38, 0.152]} />
      {/* Parasol stalls with produce */}
      {[
        [-0.55, "#d63a2f"],
        [0.55, "#2b6cb0"],
      ].map(([x, c]) => (
        <group key={x as number} position={[x as number, 0, 0.42]}>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.6, 5]} />
            <Mat color="#444" />
          </mesh>
          <mesh position={[0, 0.62, 0]} castShadow>
            <coneGeometry args={[0.3, 0.14, 8]} />
            <Mat color={c as string} />
          </mesh>
          <mesh position={[0, 0.12, 0]}>
            <boxGeometry args={[0.36, 0.08, 0.2]} />
            <Mat color="#9b6a40" />
          </mesh>
          {["#f2a03d", "#6fbf4a", "#e2453c"].map((fc, i) => (
            <mesh key={fc} position={[-0.11 + i * 0.11, 0.18, 0]}>
              <sphereGeometry args={[0.045, 8, 6]} />
              <Mat color={fc} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/** Monumen Jogja Kembali: the terraced cone-shaped monument ringed by a moat. */
function MonjaliModel() {
  return (
    <group>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.5, 0.62, 28]} />
        <meshStandardMaterial color="#5aa9c9" roughness={0.2} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <cylinderGeometry args={[0.5, 0.5, 0.08, 28]} />
        <Mat color="#d6d0c4" />
      </mesh>
      <mesh position={[0, 0.12, 0]} receiveShadow>
        <cylinderGeometry args={[0.42, 0.44, 0.08, 28]} />
        <Mat color="#e4dfd4" />
      </mesh>
      <mesh position={[0, 0.58, 0]} castShadow>
        <coneGeometry args={[0.36, 0.84, 28]} />
        <Mat color="#f4f1ea" />
      </mesh>
      {[0.3, 0.5, 0.7].map((y) => {
        const r = 0.36 * (1 - (y - 0.16) / 0.84) + 0.012;
        return (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[r, 0.014, 6, 28]} />
            <Mat color="#9aa1a8" />
          </mesh>
        );
      })}
      <mesh position={[0, 1.04, 0]}>
        <cylinderGeometry args={[0.01, 0.02, 0.14, 6]} />
        <Mat color="#c9a34a" metalness={0.5} />
      </mesh>
    </group>
  );
}

/** Jl. Kaliurang: green road sign, a small café kiosk and Mount Merapi smoking on the horizon. */
function KaliurangModel() {
  return (
    <group>
      {/* Mount Merapi */}
      <group position={[0.45, 0, -0.1]}>
        <mesh position={[0, 0.42, 0]} castShadow>
          <coneGeometry args={[0.78, 0.84, 9]} />
          <Mat color="#6f7f5b" flatShading />
        </mesh>
        <mesh position={[0, 0.72, 0]}>
          <coneGeometry args={[0.32, 0.3, 9, 1, true]} />
          <Mat color="#7d6a58" flatShading />
        </mesh>
        {[
          [0, 0.98, 0, 0.12],
          [0.1, 1.12, 0.02, 0.1],
          [0.04, 1.26, -0.02, 0.08],
        ].map(([x, y, z, r], i) => (
          <mesh key={i} position={[x, y, z]}>
            <sphereGeometry args={[r, 8, 6]} />
            <Mat color="#eef0f2" />
          </mesh>
        ))}
      </group>
      {/* Café kiosk */}
      <group position={[-0.35, 0, 0.18]}>
        <mesh position={[0, 0.22, 0]} castShadow>
          <boxGeometry args={[0.5, 0.44, 0.36]} />
          <Mat color="#f5e6cf" />
        </mesh>
        <mesh position={[0, 0.25, 0.181]}>
          <planeGeometry args={[0.36, 0.16]} />
          <meshStandardMaterial color="#ffe6a3" emissive="#ffc95a" emissiveIntensity={0.6} />
        </mesh>
        <mesh position={[0, 0.4, 0.24]} rotation={[0.5, 0, 0]}>
          <boxGeometry args={[0.56, 0.02, 0.18]} />
          <Mat color="#8b5cf6" />
        </mesh>
        <mesh position={[0, 0.46, 0]}>
          <boxGeometry args={[0.54, 0.04, 0.4]} />
          <Mat color="#4a3428" />
        </mesh>
      </group>
      {/* Green road sign */}
      <group position={[-0.95, 0, 0.1]}>
        <mesh position={[0, 0.45, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.9, 6]} />
          <Mat color="#1d3b2c" />
        </mesh>
        <Label text="Jl. KALIURANG" w={0.56} h={0.15} bg="#1f6b45" fg="#ffffff" border="#f7f1e4" position={[0, 0.82, 0.022]} />
        <mesh position={[0, 0.82, 0]}>
          <boxGeometry args={[0.58, 0.17, 0.04]} />
          <Mat color="#1f6b45" />
        </mesh>
      </group>
    </group>
  );
}

/** Kotabaru: Indies-style garden villas with steep red tile roofs and shade trees. */
function KotabaruModel() {
  const villa = (x: number, z: number, s: number, ry: number) => (
    <group position={[x, 0, z]} rotation={[0, ry, 0]} scale={s}>
      <mesh position={[0, 0.2, 0]} castShadow>
        <boxGeometry args={[0.56, 0.4, 0.44]} />
        <Mat color="#fbf8f0" />
      </mesh>
      <HipRoof w={0.66} d={0.54} h={0.34} color="#b84a2e" position={[0, 0.4, 0]} />
      <mesh position={[0, 0.2, 0.3]}>
        <boxGeometry args={[0.36, 0.02, 0.16]} />
        <Mat color="#b84a2e" />
      </mesh>
      {[-0.15, 0.15].map((cx) => (
        <mesh key={cx} position={[cx, 0.1, 0.36]}>
          <boxGeometry args={[0.03, 0.2, 0.03]} />
          <Mat color="#ffffff" />
        </mesh>
      ))}
      {[-0.18, 0, 0.18].map((wx) => (
        <mesh key={wx} position={[wx, 0.24, 0.221]}>
          <planeGeometry args={[0.08, 0.12]} />
          <meshStandardMaterial color="#2f5d50" roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
  return (
    <group>
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1.5, 0.9]} />
        <Mat color="#6dbb5e" />
      </mesh>
      {villa(-0.42, -0.05, 1, 0.08)}
      {villa(0.45, -0.1, 0.85, -0.1)}
      <group position={[0.02, 0, 0.22]}>
        <mesh position={[0, 0.2, 0]}>
          <cylinderGeometry args={[0.03, 0.04, 0.4, 6]} />
          <Mat color="#6b4a2f" />
        </mesh>
        <mesh position={[0, 0.5, 0]} castShadow>
          <sphereGeometry args={[0.2, 8, 6]} />
          <Mat color="#3f8f3a" flatShading />
        </mesh>
      </group>
    </group>
  );
}

const PLACE_MODELS: Record<string, () => ReactNode> = {
  "titik-nol": TitikNolModel,
  "stasiun-tugu": StasiunTuguModel,
  "kopi-joss": KopiJossModel,
  "alun-alun-kidul": AlunAlunKidulModel,
  "taman-sari": TamanSariModel,
  "pasar-kranggan": PasarKrangganModel,
  monjali: MonjaliModel,
  kaliurang: KaliurangModel,
  kotabaru: KotabaruModel,
};

export const hasPlaceModel = (tileId: string) => tileId in PLACE_MODELS;

export function PlaceModel({ tileId }: { tileId: string }) {
  const Model = PLACE_MODELS[tileId];
  return Model ? <Model /> : null;
}
