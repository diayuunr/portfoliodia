"use client";

import { useEffect, useRef, useState } from "react";
import { ContactShadows, RoundedBox, Sparkles } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";

export interface GalleryDoorsSceneProps {
  /** True while hovering either the 3D doors or the "Open the doors" CTA button. */
  hovered: boolean;
  /** True once clicked: swings doors wide open and glides camera toward the sunlit gallery. */
  opening: boolean;
  isDesktop: boolean;
  reducedMotion?: boolean;
  quality?: "low" | "high";
  onHoverChange: (hovered: boolean) => void;
  onEnter: () => void;
}

const FLOOR_Y = -1.65;
const DOOR_H = 3.25;
const OPENING_HALF_W = 1.28;
const LEAF_W = 1.26;
const DOOR_TOP_Y = FLOOR_Y + DOOR_H;
const DOOR_MID_Y = FLOOR_Y + DOOR_H / 2;

/**
 * Full-screen 3D Grand Double Doors diorama styled to match the warm sunlit corridor
 * inside /projects and the immersive architectural framing of AboutSection.
 */
export default function GalleryDoorsScene({
  hovered,
  opening,
  isDesktop,
  reducedMotion = false,
  quality = "high",
  onHoverChange,
  onEnter,
}: GalleryDoorsSceneProps) {
  const dioramaRef = useRef<THREE.Group>(null);
  const leftHingeRef = useRef<THREE.Group>(null);
  const rightHingeRef = useRef<THREE.Group>(null);
  const spillLightRef = useRef<THREE.PointLight>(null);

  const [meshHover, setMeshHover] = useState(false);
  const pointerNdc = useRef({ x: 0, y: 0 });
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;

  const isActiveHover = hovered || meshHover;

  // Global cursor parallax for subtle architectural 3D depth
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pointerNdc.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerNdc.current.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (typeof document !== "undefined") document.body.style.cursor = "auto";
    };
  }, []);

  useFrame((_state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const motion = reducedMotion ? 0 : 1;

    // 1. Hinged grand double doors: gently ajar on hover, wide open on click
    const targetOpenAngle = opening ? 1.78 : isActiveHover ? 0.24 : 0;
    const doorLerp = reducedMotion ? 1 : Math.min(1, dt * (opening ? 5.2 : 6.0));
    if (leftHingeRef.current) {
      leftHingeRef.current.rotation.y = THREE.MathUtils.lerp(leftHingeRef.current.rotation.y, targetOpenAngle, doorLerp);
    }
    if (rightHingeRef.current) {
      rightHingeRef.current.rotation.y = THREE.MathUtils.lerp(rightHingeRef.current.rotation.y, -targetOpenAngle, doorLerp);
    }

    // 2. Warm light spilling out of the sunlit gallery as doors crack open
    if (spillLightRef.current) {
      const targetIntensity = opening ? 16 : isActiveHover ? 10 : 5.5;
      spillLightRef.current.intensity = THREE.MathUtils.lerp(spillLightRef.current.intensity, targetIntensity, Math.min(1, dt * 6));
    }

    // 3. Framing & subtle parallax + cinematic walk-in glide on open
    const baseCamX = isDesktop ? 1.45 : 0;
    const baseCamY = isDesktop ? 0.35 : 0.1;
    const baseCamZ = isDesktop ? 7.2 : 8.8;

    const targetCamX = opening ? 0 : baseCamX + pointerNdc.current.x * 0.38 * motion;
    const targetCamY = opening ? 0.15 : baseCamY + pointerNdc.current.y * 0.22 * motion;
    const targetCamZ = opening ? 2.8 : baseCamZ;

    const camLerp = Math.min(1, dt * (opening ? 3.8 : 4.2));
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetCamX, camLerp);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetCamY, camLerp);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetCamZ, camLerp);

    const lookX = opening ? 0 : isDesktop ? 0.85 : 0;
    const lookY = opening ? 0.1 : isDesktop ? 0.15 : -0.75;
    camera.lookAt(lookX, lookY, 0);
  });

  const handleOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setMeshHover(true);
    onHoverChange(true);
    if (e.pointerType !== "touch" && typeof document !== "undefined") {
      document.body.style.cursor = "pointer";
    }
  };

  const handleOut = () => {
    setMeshHover(false);
    onHoverChange(false);
    if (typeof document !== "undefined") {
      document.body.style.cursor = "auto";
    }
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (!opening) onEnter();
  };

  return (
    <>
      {/* Warm cozy studio lighting matching Hero & AboutSection */}
      <ambientLight intensity={0.62} color="#fff1df" />
      <hemisphereLight args={["#ffe3be", "#241913", 0.65]} />
      <directionalLight position={[-3.5, 5, 6]} intensity={1.15} color="#ffe0b8" />
      <directionalLight position={[4, 3, 2]} intensity={0.55} color="#ffb973" />

      {/* Warm golden spill light coming from inside the sunlit gallery behind the doors */}
      <pointLight ref={spillLightRef} position={[0, 0.5, -1.4]} color="#ffd28a" intensity={5.5} distance={14} decay={2} />

      <group
        ref={dioramaRef}
        position={[0, isDesktop ? 0.05 : 0.45, 0]}
        rotation={[0, isDesktop ? 0.22 : 0, 0]}
      >
        {/* Soft grounded contact shadow on the dark studio floor */}
        <ContactShadows
          position={[0, FLOOR_Y + 0.012, 1.2]}
          opacity={0.5}
          scale={11}
          blur={2.5}
          far={4}
          resolution={256}
          color="#0d0806"
          frames={reducedMotion ? 1 : Infinity}
        />

        {/* Red velvet carpet rolling out from the grand doorway toward the visitor */}
        <group position={[0, FLOOR_Y + 0.015, 0.35]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[2.55, 6.6]} />
            <meshStandardMaterial color="#a6242d" roughness={0.93} metalness={0} />
          </mesh>
          {[-1.2, 1.2].map((x) => (
            <mesh key={x} position={[x, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.065, 6.6]} />
              <meshStandardMaterial color="#d8a654" roughness={0.52} metalness={0.35} />
            </mesh>
          ))}
        </group>

        {/* Sunlit interior corridor chamber peeking from behind the double doors */}
        <group position={[0, 0, -2.1]}>
          {/* Bright sunlit cream back glow */}
          <mesh position={[0, 0.45, -1.9]}>
            <planeGeometry args={[4.4, 4.4]} />
            <meshStandardMaterial color="#fff7e6" emissive="#ffe0a8" emissiveIntensity={1.15} roughness={0.4} />
          </mesh>
          {/* Interior sunlit left & right walls with tiny framed artwork hints */}
          {([-1, 1] as const).map((side) => (
            <group key={side}>
              <mesh position={[side * 2.1, 0.45, 0]} rotation={[0, -side * (Math.PI / 2), 0]}>
                <planeGeometry args={[4.2, 4.4]} />
                <meshStandardMaterial color="#f6efe4" roughness={0.9} />
              </mesh>
              <RoundedBox
                args={[1.25, 0.85, 0.06]}
                radius={0.015}
                smoothness={3}
                position={[side * 2.04, 0.35, -0.35]}
                rotation={[0, -side * (Math.PI / 2), 0]}
              >
                <meshStandardMaterial color="#5b3d28" roughness={0.75} />
              </RoundedBox>
              <mesh position={[side * 2.0, 0.35, -0.35]} rotation={[0, -side * (Math.PI / 2), 0]}>
                <planeGeometry args={[1.05, 0.68]} />
                <meshStandardMaterial color="#fffaf0" emissive="#ffe5bc" emissiveIntensity={0.25} roughness={0.85} />
              </mesh>
            </group>
          ))}
          {/* Interior ceiling */}
          <mesh position={[0, 2.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[4.4, 4.2]} />
            <meshStandardMaterial color="#fff9ef" emissive="#ffefd1" emissiveIntensity={0.5} roughness={0.8} />
          </mesh>
        </group>

        {/* Ivory architectural entrance surround + arched glowing transom */}
        <group>
          {([-1, 1] as const).map((side) => (
            <group key={side}>
              {/* Outer ivory pier */}
              <RoundedBox
                args={[1.05, 4.45, 0.36]}
                radius={0.03}
                smoothness={3}
                position={[side * (OPENING_HALF_W + 0.52), FLOOR_Y + 2.225, 0]}
              >
                <meshStandardMaterial color="#f6efe3" roughness={0.88} />
              </RoundedBox>
              {/* Fluted jamb column */}
              <RoundedBox
                args={[0.24, 4.48, 0.44]}
                radius={0.025}
                smoothness={3}
                position={[side * (OPENING_HALF_W + 0.1), FLOOR_Y + 2.24, 0.04]}
              >
                <meshStandardMaterial color="#fffaf2" roughness={0.84} />
              </RoundedBox>
              {/* Warm honey-oak baseboard */}
              <mesh position={[side * (OPENING_HALF_W + 0.52), FLOOR_Y + 0.16, 0.2]}>
                <boxGeometry args={[1.08, 0.32, 0.08]} />
                <meshStandardMaterial color="#c48d59" roughness={0.76} />
              </mesh>
            </group>
          ))}

          {/* Top ivory entablature header */}
          <RoundedBox
            args={[OPENING_HALF_W * 2 + 2.1, 1.32, 0.36]}
            radius={0.03}
            smoothness={3}
            position={[0, DOOR_TOP_Y + 0.66, 0]}
          >
            <meshStandardMaterial color="#f6efe3" roughness={0.88} />
          </RoundedBox>

          {/* Horizontal honey-oak door lintel */}
          <RoundedBox args={[OPENING_HALF_W * 2 + 0.52, 0.16, 0.46]} radius={0.02} smoothness={3} position={[0, DOOR_TOP_Y + 0.06, 0.05]}>
            <meshStandardMaterial color="#c48d59" roughness={0.74} />
          </RoundedBox>

          {/* Glowing sunlit arched transom window above the double doors */}
          <mesh position={[0, DOOR_TOP_Y + 0.12, 0.19]}>
            <circleGeometry args={[1.06, 36, 0, Math.PI]} />
            <meshStandardMaterial
              color="#fff8e8"
              emissive="#ffdfa6"
              emissiveIntensity={isActiveHover || opening ? 1.2 : 0.85}
              roughness={0.35}
            />
          </mesh>
          {/* Honey-oak arch molding over the transom */}
          <mesh position={[0, DOOR_TOP_Y + 0.12, 0.21]}>
            <torusGeometry args={[1.1, 0.075, 16, 40, Math.PI]} />
            <meshStandardMaterial color="#c48d59" roughness={0.74} />
          </mesh>
        </group>

        {/* Interactive Hinged Left & Right Honey-Oak Double Doors */}
        <group
          ref={leftHingeRef}
          position={[-OPENING_HALF_W, DOOR_MID_Y, 0.04]}
          onClick={handleClick}
          onPointerOver={handleOver}
          onPointerOut={handleOut}
        >
          <CtaDoorLeaf side={-1} highlighted={isActiveHover && !opening} />
        </group>
        <group
          ref={rightHingeRef}
          position={[OPENING_HALF_W, DOOR_MID_Y, 0.04]}
          onClick={handleClick}
          onPointerOver={handleOver}
          onPointerOut={handleOut}
        >
          <CtaDoorLeaf side={1} highlighted={isActiveHover && !opening} />
        </group>

        {/* Subtle warm floating lantern dust around the doorway */}
        {!reducedMotion && (
          <Sparkles
            count={quality === "low" ? 16 : 34}
            scale={[5.2, 4.2, 3.2]}
            position={[0, 0.5, 0.8]}
            size={2.2}
            speed={0.2}
            opacity={0.55}
            color="#ffd494"
          />
        )}
      </group>
    </>
  );
}

/** One honey-oak & brass leaf of the 3D entrance double doors. */
function CtaDoorLeaf({ side, highlighted }: { side: -1 | 1; highlighted: boolean }) {
  const offsetX = -side * (LEAF_W / 2);
  const handleX = -side * (LEAF_W - 0.16);

  return (
    <group>
      {/* Main warm honey-oak door slab */}
      <RoundedBox args={[LEAF_W, DOOR_H, 0.11]} radius={0.018} smoothness={3} position={[offsetX, 0, 0]}>
        <meshStandardMaterial color={highlighted ? "#c78b54" : "#b87d48"} roughness={0.76} metalness={0.04} />
      </RoundedBox>

      {/* Upper glowing frosted-glass window */}
      <RoundedBox args={[LEAF_W * 0.64, DOOR_H * 0.36, 0.125]} radius={0.014} smoothness={3} position={[offsetX, 0.56, 0]}>
        <meshStandardMaterial
          color="#fff6e6"
          emissive="#ffe0ab"
          emissiveIntensity={highlighted ? 0.82 : 0.52}
          roughness={0.35}
        />
      </RoundedBox>

      {/* Window muntin crossbars */}
      <mesh position={[offsetX, 0.56, 0]}>
        <boxGeometry args={[0.045, DOOR_H * 0.36, 0.135]} />
        <meshStandardMaterial color="#9c6434" roughness={0.76} />
      </mesh>
      <mesh position={[offsetX, 0.56, 0]}>
        <boxGeometry args={[LEAF_W * 0.64, 0.045, 0.135]} />
        <meshStandardMaterial color="#9c6434" roughness={0.76} />
      </mesh>

      {/* Lower recessed wood molding panel */}
      <RoundedBox args={[LEAF_W * 0.66, DOOR_H * 0.32, 0.12]} radius={0.012} smoothness={3} position={[offsetX, -0.78, 0]}>
        <meshStandardMaterial color="#9d6637" roughness={0.8} />
      </RoundedBox>
      <RoundedBox args={[LEAF_W * 0.54, DOOR_H * 0.24, 0.126]} radius={0.01} smoothness={3} position={[offsetX, -0.78, 0]}>
        <meshStandardMaterial color="#b47945" roughness={0.76} />
      </RoundedBox>

      {/* Polished brass pull handles */}
      {([0.09, -0.09] as const).map((zPos) => (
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
