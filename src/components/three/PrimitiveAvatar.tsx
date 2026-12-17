"use client";

import { useRef } from "react";
import type { Group, Mesh } from "three";
import { BlobShadow, useInteraction } from "./avatarShared";
import { useCharacterRig } from "./useCharacterRig";

/**
 * Diayu's avatar, built from primitives to match the reference render:
 * black hijab framing a round face, round brown glasses, black uniform shirt
 * with blue piping, chest pockets, rolled sleeves with badges, black trousers
 * and dark-brown shoes. Proportions were measured from the reference image
 * (≈3.1 units tall, feet on `floorY`).
 *
 * Group hierarchy (what the rig animates):
 *   root ─ legs, torso (breathes) ─ jacket + hijab drape
 *        ├ arms (right one waves)
 *        └ head (tracks cursor) ─ face, hijab, glasses, eyes (blink)
 */

const C = {
  skin: "#f4c49c",
  nose: "#eeb48c",
  cheek: "#ec8f84",
  lip: "#b9664f",
  brow: "#3b2519",
  sclera: "#fbf6f0",
  iris: "#5a2f17",
  pupil: "#180b06",
  frame: "#4b2a1c",
  hijab: "#202024",
  jacket: "#232227",
  jacketPanel: "#34333a",
  piping: "#2b5fe0",
  button: "#3d3c43",
  badge: "#d8d4cc",
  pants: "#1c1b1f",
  shoes: "#3b2118",
} as const;

/** Soft clay-like materials, like the reference render. */
const Fabric = ({ color }: { color: string }) => <meshStandardMaterial color={color} roughness={0.92} metalness={0} />;
const Skin = ({ color = C.skin }: { color?: string }) => <meshStandardMaterial color={color} roughness={0.6} />;

/* ---- Torso geometry: a gently tapered cylinder (boxy shirt) ---- */
const TORSO_BOTTOM = -0.52;
const TORSO_HEIGHT = 1.0;
const R_BOTTOM = 0.47;
const R_TOP = 0.36;
const TAPER = (R_BOTTOM - R_TOP) / TORSO_HEIGHT; // radius change per unit of height
/** Radius of the shirt at height y (body space). */
const shirtR = (y: number) => R_BOTTOM - (y - TORSO_BOTTOM) * TAPER;
/** Detail placed on the shirt surface at (x, y): position + rotation that follow its curve. */
function onShirt(x: number, y: number, lift = 0.006) {
  const r = shirtR(y);
  const a = Math.asin(Math.max(-0.95, Math.min(0.95, x / r)));
  return {
    position: [Math.sin(a) * (r + lift), y, Math.cos(a) * (r + lift)] as [number, number, number],
    rotation: [-Math.atan(TAPER), a, 0] as [number, number, number],
  };
}

/* ---- Face geometry: ellipsoid centred at FACE_Z inside the head group ---- */
const FACE = { rx: 0.5, ry: 0.52, rz: 0.375, z: 0.2 };
/** Z of the face surface at (x, y), so features sit on the skin. */
const faceZ = (x: number, y: number, lift = 0) =>
  FACE.z + FACE.rz * Math.sqrt(Math.max(0, 1 - (x / FACE.rx) ** 2 - (y / FACE.ry) ** 2)) + lift;

const ARM_REST = 0.12;
const SHOULDER: [number, number] = [0.5, 0.42];
const HEAD_Y = 1.19;

export default function PrimitiveAvatar({ reducedMotion, floorY }: { reducedMotion: boolean; floorY: number }) {
  const root = useRef<Group>(null);
  const head = useRef<Group>(null);
  const torso = useRef<Group>(null);
  const waveArm = useRef<Group>(null);
  const eyes = useRef<Group>(null);
  const shadow = useRef<Mesh>(null);

  const { wave } = useCharacterRig({ root, head, torso, waveArm, eyes, shadow }, { reducedMotion, armRest: ARM_REST });
  const handlers = useInteraction(wave);

  return (
    <group>
      <BlobShadow shadowRef={shadow} floorY={floorY} radius={0.72} />

      <group ref={root} {...handlers}>
        <Legs />

        <group ref={torso}>
          <Jacket />
          <HijabDrape />
        </group>

        <group position={[-SHOULDER[0], SHOULDER[1], 0]} rotation={[0, 0, -ARM_REST]}>
          <Arm side={-1} />
        </group>
        <group ref={waveArm} position={[SHOULDER[0], SHOULDER[1], 0]} rotation={[0, 0, ARM_REST]}>
          <Arm side={1} />
        </group>

        <group ref={head} position={[0, HEAD_Y, 0]}>
          <HeadAndHijab />
          <Face eyesRef={eyes} />
          <Glasses />
        </group>
      </group>
    </group>
  );
}

/* -------------------------------------------------------------------------- */

function Legs() {
  return (
    <>
      {[-0.19, 0.19].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, -0.68, 0]}>
            <capsuleGeometry args={[0.14, 0.22, 6, 18]} />
            <Fabric color={C.pants} />
          </mesh>
          <mesh position={[0, -0.985, 0.05]} scale={[1, 0.6, 1.3]}>
            <sphereGeometry args={[0.16, 24, 16]} />
            <meshStandardMaterial color={C.shoes} roughness={0.55} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function Jacket() {
  const midY = TORSO_BOTTOM + TORSO_HEIGHT / 2;
  const placketTop = 0.24;
  const placketLen = placketTop - TORSO_BOTTOM - 0.02;
  const placketY = TORSO_BOTTOM + 0.02 + placketLen / 2;
  const placket = onShirt(0.03, placketY, 0.004);

  return (
    <group>
      {/* Shirt body */}
      <mesh position={[0, midY, 0]}>
        <cylinderGeometry args={[R_TOP, R_BOTTOM, TORSO_HEIGHT, 48]} />
        <Fabric color={C.jacket} />
      </mesh>
      {/* Rounded hem */}
      <mesh position={[0, TORSO_BOTTOM + 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[R_BOTTOM - 0.005, 0.022, 8, 48]} />
        <Fabric color={C.jacket} />
      </mesh>
      {/* Shoulders */}
      <mesh position={[0, 0.42, -0.02]} scale={[1.27, 0.5, 0.88]}>
        <sphereGeometry args={[0.43, 32, 20]} />
        <Fabric color={C.jacket} />
      </mesh>

      {/* Blue yoke piping across the chest (passes under the hijab drape) */}
      <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, Math.PI / 2 - 1.15]}>
        <torusGeometry args={[shirtR(0.22) + 0.004, 0.009, 6, 40, 2.3]} />
        <meshStandardMaterial color={C.piping} roughness={0.5} />
      </mesh>
      {/* Blue placket piping down the front */}
      <mesh position={placket.position} rotation={placket.rotation}>
        <boxGeometry args={[0.018, placketLen, 0.008]} />
        <meshStandardMaterial color={C.piping} roughness={0.5} />
      </mesh>

      {/* Buttons */}
      {[0.12, -0.07, -0.25, -0.43].map((y) => {
        const p = onShirt(-0.01, y, 0.01);
        return (
          <mesh key={y} position={p.position} rotation={[p.rotation[0] + Math.PI / 2, p.rotation[1], 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.012, 14]} />
            <meshStandardMaterial color={C.button} roughness={0.4} />
          </mesh>
        );
      })}

      {/* Chest pockets with flaps and buttons */}
      {[-0.22, 0.22].map((x) => {
        const body = onShirt(x, 0.0, 0.008);
        const flap = onShirt(x, 0.12, 0.016);
        const btn = onShirt(x, 0.1, 0.03);
        return (
          <group key={x}>
            <mesh position={body.position} rotation={body.rotation}>
              <boxGeometry args={[0.2, 0.22, 0.012]} />
              <Fabric color={C.jacketPanel} />
            </mesh>
            <mesh position={flap.position} rotation={flap.rotation}>
              <boxGeometry args={[0.215, 0.065, 0.016]} />
              <Fabric color={C.jacketPanel} />
            </mesh>
            <mesh position={btn.position} rotation={[btn.rotation[0] + Math.PI / 2, btn.rotation[1], 0]}>
              <cylinderGeometry args={[0.014, 0.014, 0.01, 12]} />
              <meshStandardMaterial color={C.button} roughness={0.4} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/** The hijab's lower part: wraps the neck and drapes over shoulders and chest. */
function HijabDrape() {
  return (
    <group>
      {/* Cape: wide over the shoulders, tapering to a rounded tip on the chest, tucked behind the chin */}
      <mesh position={[0, 0.58, -0.08]} scale={[0.92, 0.42, 0.86]}>
        <sphereGeometry args={[0.62, 48, 32]} />
        <Fabric color={C.hijab} />
      </mesh>
      {/* Front panel: hangs from under the chin and tucks into the shirt around mid-chest */}
      <mesh position={[0, 0.44, 0.2]} scale={[0.95, 0.85, 0.55]}>
        <sphereGeometry args={[0.4, 40, 28]} />
        <Fabric color={C.hijab} />
      </mesh>
    </group>
  );
}

function Arm({ side }: { side: -1 | 1 }) {
  return (
    <>
      {/* Sleeve */}
      <mesh position={[0, -0.24, 0]}>
        <capsuleGeometry args={[0.125, 0.3, 6, 18]} />
        <Fabric color={C.jacket} />
      </mesh>
      {/* Rolled cuff */}
      <mesh position={[0, -0.47, 0]}>
        <cylinderGeometry args={[0.14, 0.135, 0.09, 24]} />
        <Fabric color={C.jacket} />
      </mesh>
      {/* Badge on the outer upper sleeve */}
      <mesh position={[side * 0.128, -0.14, 0.02]} rotation={[0, side * (Math.PI / 2 - 0.15), 0]}>
        <circleGeometry args={[0.05, 20]} />
        <meshStandardMaterial color={C.badge} roughness={0.7} />
      </mesh>
      <mesh position={[side * 0.13, -0.14, 0.02]} rotation={[0, side * (Math.PI / 2 - 0.15), 0]}>
        <ringGeometry args={[0.026, 0.034, 20]} />
        <meshStandardMaterial color={C.jacket} roughness={0.7} />
      </mesh>
      {/* Mitten hand */}
      <mesh position={[0, -0.61, 0.01]} scale={[1, 1.15, 0.95]}>
        <sphereGeometry args={[0.115, 22, 18]} />
        <Skin />
      </mesh>
    </>
  );
}

function HeadAndHijab() {
  return (
    <>
      {/* Hijab dome around the head */}
      <mesh position={[0, 0.08, -0.18]} scale={[1, 1.02, 1]}>
        <sphereGeometry args={[0.7, 48, 36]} />
        <Fabric color={C.hijab} />
      </mesh>
      {/* Thick rounded edge framing the face */}
      <mesh position={[0, 0.02, 0.3]} rotation={[-0.12, 0, 0]} scale={[1, 1.08, 1]}>
        <torusGeometry args={[0.49, 0.075, 16, 56]} />
        <Fabric color={C.hijab} />
      </mesh>
    </>
  );
}

function Face({ eyesRef }: { eyesRef: React.Ref<Group> }) {
  return (
    <>
      {/* Face */}
      <mesh position={[0, 0, FACE.z]} scale={[FACE.rx / 0.5, FACE.ry / 0.5, FACE.rz / 0.5]}>
        <sphereGeometry args={[0.5, 48, 36]} />
        <Skin />
      </mesh>

      {/* Eyebrows: short, thick, slightly arched */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.2, 0.2, faceZ(0.2, 0.2, 0.012)]} rotation={[0, s * 0.35, Math.PI / 2 + s * 0.1]}>
          <capsuleGeometry args={[0.026, 0.1, 4, 10]} />
          <meshStandardMaterial color={C.brow} roughness={0.8} />
        </mesh>
      ))}

      {/* Eyes (this group blinks) */}
      <group ref={eyesRef} position={[0, -0.03, 0]}>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.2, 0, faceZ(0.2, -0.03, -0.01)]} rotation={[0, s * 0.3, 0]}>
            <mesh scale={[1, 1.12, 0.4]}>
              <sphereGeometry args={[0.088, 22, 16]} />
              <meshStandardMaterial color={C.sclera} roughness={0.35} />
            </mesh>
            <mesh position={[0, -0.004, 0.014]} scale={[1, 1.1, 0.4]}>
              <sphereGeometry args={[0.068, 22, 16]} />
              <meshStandardMaterial color={C.iris} roughness={0.3} />
            </mesh>
            <mesh position={[0, -0.004, 0.024]} scale={[1, 1.1, 0.4]}>
              <sphereGeometry args={[0.036, 16, 12]} />
              <meshBasicMaterial color={C.pupil} />
            </mesh>
            <mesh position={[0.018, 0.024, 0.034]}>
              <sphereGeometry args={[0.015, 10, 8]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          </group>
        ))}
      </group>

      {/* Button nose */}
      <mesh position={[0, -0.12, faceZ(0, -0.12, 0.012)]} scale={[1, 0.9, 0.8]}>
        <sphereGeometry args={[0.056, 20, 14]} />
        <Skin color={C.nose} />
      </mesh>

      {/* Blush */}
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          position={[s * 0.33, -0.13, faceZ(0.33, -0.13, 0.004)]}
          rotation={[0, s * 0.7, 0]}
          scale={[1, 0.7, 0.25]}
        >
          <sphereGeometry args={[0.085, 18, 12]} />
          <meshBasicMaterial color={C.cheek} transparent opacity={0.45} depthWrite={false} />
        </mesh>
      ))}

      {/* Gentle smile: a shallow arc */}
      <mesh position={[0, -0.29 + 0.15, faceZ(0, -0.29, 0.004)]} rotation={[0.1, 0, -Math.PI / 2 - 0.5]}>
        <torusGeometry args={[0.15, 0.012, 8, 28, 1.0]} />
        <meshStandardMaterial color={C.lip} roughness={0.6} />
      </mesh>
    </>
  );
}

function Glasses() {
  const z = faceZ(0.24, -0.03, 0.07);
  return (
    <group position={[0, -0.03, 0]}>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.245, 0, z]} rotation={[0, s * 0.18, 0]}>
          <mesh>
            <torusGeometry args={[0.18, 0.017, 10, 40]} />
            <meshStandardMaterial color={C.frame} roughness={0.35} />
          </mesh>
          {/* Lens: faint glassy sheen */}
          <mesh>
            <circleGeometry args={[0.175, 32]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.08} roughness={0.05} depthWrite={false} />
          </mesh>
          {/* Temple arm back into the hijab */}
          <mesh position={[s * 0.19, 0.02, -0.17]}>
            <boxGeometry args={[0.016, 0.016, 0.34]} />
            <meshStandardMaterial color={C.frame} roughness={0.35} />
          </mesh>
        </group>
      ))}
      {/* Bridge */}
      <mesh position={[0, 0.005, z + 0.01]}>
        <torusGeometry args={[0.045, 0.014, 8, 16, Math.PI]} />
        <meshStandardMaterial color={C.frame} roughness={0.35} />
      </mesh>
    </group>
  );
}
