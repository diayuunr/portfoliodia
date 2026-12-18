"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ContactShadows, RoundedBox, Sparkles, useTexture } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { Project } from "@/data/portfolio";

/* -------------------------------------------------------------------------- */
/*  Shared scroll state & prop contracts                                      */
/* -------------------------------------------------------------------------- */

export interface GalleryScrollState {
  /** Smoothly damped continuous exhibit index (0 .. count - 1). */
  current: number;
  /** Target exhibit index driven by drag, wheel, arrows, or clicks. */
  target: number;
  /** Signed instantaneous scroll velocity used for GLSL curvature & lean. */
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
/*  Layout & shader constants                                                 */
/* -------------------------------------------------------------------------- */

const FRAME_W = 3.2;
const FRAME_H = 2.0;
const PLANE_ASPECT = FRAME_W / FRAME_H;
const MAT_PAD = 0.14;
const BEZEL_PAD = 0.06;
const SPACING = 4.15;
const FLOOR_Y = -1.62;
const SNAP_DELAY_MS = 220;

const ARTWORK_VERTEX_SHADER = /* glsl */ `
  uniform float uVelocity;
  uniform float uHover;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Velocity-reactive tactile canvas curvature (Shutabug-style momentum flex)
    float arc = sin(uv.x * 3.14159265);
    float vArc = sin(uv.y * 3.14159265);
    pos.z += arc * min(abs(uVelocity), 1.4) * 0.22;
    pos.x += (uv.y - 0.5) * clamp(uVelocity, -1.2, 1.2) * 0.13;

    // Gentle center pillow lift on pointer hover
    pos.z += arc * vArc * uHover * 0.055;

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

    // Subtle smooth hover zoom toward the top-center
    float zoom = 1.0 - uHover * 0.04;
    uv = (uv - vec2(0.5, 0.55)) * zoom + vec2(0.5, 0.55);

    vec4 tex = texture2D(uMap, uv);

    // Warm overhead gallery spotlight + gentle hover sheen
    float spotDist = distance(vUv, mix(vec2(0.5, 0.72), uPointer, uHover * 0.65));
    float spot = smoothstep(0.95, 0.05, spotDist);
    vec3 warmTint = vec3(1.0, 0.92, 0.82);

    float brightness = mix(0.56, 1.0, max(uFocus, uHover * 0.85));
    vec3 color = tex.rgb * brightness;
    color += warmTint * spot * (0.045 * uFocus + 0.09 * uHover);

    // Soft editorial vignette
    float vig = smoothstep(1.15, 0.35, length(vUv - 0.5));
    color *= mix(0.88, 1.0, vig);

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/* -------------------------------------------------------------------------- */
/*  Main 3D Gallery Scene                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Interactive 3D WebGL exhibition room featuring a curved spatial arc of museum-framed
 * project artworks with momentum-reactive GLSL shaders, subtle camera parallax, warm
 * gallery lighting, and grounded contact shadows.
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
  const count = projects.length;
  const reportedRef = useRef(activeIndex);
  const pointerNdc = useRef({ x: 0, y: 0 });
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const { width, height } = useThree((s) => s.size);

  // Track subtle global pointer position for 3D camera parallax
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      pointerNdc.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerNdc.current.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  // Keep reported index synced when filters change
  useEffect(() => {
    reportedRef.current = activeIndex;
  }, [activeIndex]);

  // Physics loop: smooth momentum damping, soft magnetic snap, and responsive parallax camera
  useFrame((_state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const s = scrollRef.current;
    const maxIndex = Math.max(0, count - 1);

    // Softly clamp target within exhibition bounds
    s.target = THREE.MathUtils.clamp(s.target, 0, maxIndex);

    // Gentle magnetic snap to the nearest centered piece shortly after input stops
    if (!s.dragging && performance.now() - s.lastInputAt > SNAP_DELAY_MS) {
      const nearest = Math.round(s.target);
      s.target = THREE.MathUtils.lerp(s.target, nearest, Math.min(1, dt * 6));
    }

    const prev = s.current;
    const lerpFactor = reducedMotion ? 1 : Math.min(1, dt * 8.5);
    s.current = THREE.MathUtils.lerp(s.current, s.target, lerpFactor);
    if (Math.abs(s.target - s.current) < 0.0004) s.current = s.target;

    const rawVel = dt > 0 ? (s.current - prev) / dt : 0;
    s.velocity = reducedMotion ? 0 : THREE.MathUtils.lerp(s.velocity, rawVel * 0.28, Math.min(1, dt * 10));

    // Notify HUD only when the active centered exhibit actually changes
    const rounded = THREE.MathUtils.clamp(Math.round(s.current), 0, maxIndex);
    if (rounded !== reportedRef.current) {
      reportedRef.current = rounded;
      onActiveChange(rounded);
    }

    // Responsive camera distance + subtle pointer parallax so the 3D space breathes
    if (width > 0 && height > 0) {
      const aspect = width / height;
      const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const fitWidthZ = (FRAME_W * 0.78) / (tanHalfFov * aspect);
      const baseZ = Math.max(6.2, fitWidthZ);
      const motion = reducedMotion ? 0 : 1;

      const targetCamX = pointerNdc.current.x * 0.34 * motion;
      const targetCamY = 0.16 + pointerNdc.current.y * 0.2 * motion;
      const targetCamZ = baseZ + Math.min(0.45, Math.abs(s.velocity) * 0.26) * motion;

      camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetCamX, Math.min(1, dt * 4));
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetCamY, Math.min(1, dt * 4));
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetCamZ, Math.min(1, dt * 5));
      camera.lookAt(0, 0.04, 0);
    }
  });

  return (
    <>
      {/* Warm museum gallery lighting */}
      <ambientLight intensity={0.62} color="#fff2e2" />
      <hemisphereLight args={["#ffe4c4", "#241b16", 0.55]} />
      <directionalLight position={[-3, 4.5, 5]} intensity={1.15} color="#ffe0bc" />
      <directionalLight position={[3.5, 2.5, 3]} intensity={0.55} color="#ffd0a1" />
      <pointLight position={[0, 2.6, 2.4]} intensity={4.5} distance={10} decay={2} color="#ffb969" />

      {/* Subtle dark matte studio floor */}
      <mesh position={[0, FLOOR_Y, -0.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[14, 64]} />
        <meshStandardMaterial color="#181412" roughness={0.94} metalness={0.04} />
      </mesh>

      {/* Soft grounded shadow strip under the floating exhibits */}
      <ContactShadows
        position={[0, FLOOR_Y + 0.015, 0.2]}
        opacity={0.48}
        scale={14}
        blur={2.6}
        far={4.2}
        resolution={256}
        color="#0e0907"
        frames={reducedMotion ? 1 : Infinity}
      />

      {/* Curved 3D exhibition ribbon */}
      <group position={[0, 0.08, 0]}>
        {projects.map((project, index) => (
          <GalleryExhibitFrame
            key={project.slug}
            project={project}
            index={index}
            scrollRef={scrollRef}
            reducedMotion={reducedMotion}
            onFocusIndex={onFocusIndex}
            onSelectProject={onSelectProject}
          />
        ))}
      </group>

      {/* Subtle warm lantern dust matching the Hero & Studio Desk scenes */}
      {!reducedMotion && (
        <Sparkles
          count={quality === "low" ? 18 : 38}
          scale={[12, 4.5, 4.5]}
          position={[0, 0.6, -0.6]}
          size={2.2}
          speed={0.2}
          opacity={0.45}
          color="#ffd499"
        />
      )}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*  Individual 3D Framed Exhibit                                              */
/* -------------------------------------------------------------------------- */

interface GalleryExhibitFrameProps {
  project: Project;
  index: number;
  scrollRef: React.MutableRefObject<GalleryScrollState>;
  reducedMotion: boolean;
  onFocusIndex: (index: number) => void;
  onSelectProject: (project: Project) => void;
}

function GalleryExhibitFrame({
  project,
  index,
  scrollRef,
  reducedMotion,
  onFocusIndex,
  onSelectProject,
}: GalleryExhibitFrameProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const hoverAmount = useRef(0);
  const pointerLocal = useRef(new THREE.Vector2(0.5, 0.65));

  const outerW = FRAME_W + (MAT_PAD + BEZEL_PAD) * 2;
  const outerH = FRAME_H + (MAT_PAD + BEZEL_PAD) * 2;
  const matW = FRAME_W + MAT_PAD * 2;
  const matH = FRAME_H + MAT_PAD * 2;

  useEffect(() => {
    return () => {
      if (typeof document !== "undefined") document.body.style.cursor = "auto";
    };
  }, []);

  useFrame((state, rawDelta) => {
    const g = groupRef.current;
    if (!g) return;

    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const s = scrollRef.current;
    const offset = index - s.current;
    const absOffset = Math.abs(offset);
    const focus = THREE.MathUtils.clamp(1 - absOffset * 0.9, 0, 1);

    hoverAmount.current = THREE.MathUtils.lerp(hoverAmount.current, hovered ? 1 : 0, Math.min(1, dt * 9));

    // Curved 3D spatial exhibition arc: center piece glides forward, side pieces curve in depth
    const x = offset * SPACING;
    const z = -Math.min(2.8, offset * offset * 0.46) + focus * 0.56 + hoverAmount.current * 0.14;
    const floatY = reducedMotion ? 0 : Math.sin(t * 0.95 + index * 1.25) * 0.032;
    const y = floatY + hoverAmount.current * 0.075;

    g.position.set(x, y, z);

    // Angle pieces subtly toward the viewer along the concave arc + lean with drag velocity
    const arcRotY = THREE.MathUtils.clamp(-offset * 0.24, -0.58, 0.58);
    const velLeanY = reducedMotion ? 0 : THREE.MathUtils.clamp(s.velocity * 0.11, -0.22, 0.22);
    const hoverTiltY = hovered ? (pointerLocal.current.x - 0.5) * 0.12 : 0;
    const hoverTiltX = hovered ? (0.5 - pointerLocal.current.y) * 0.08 : 0;

    g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, arcRotY + velLeanY + hoverTiltY, Math.min(1, dt * 10));
    g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, hoverTiltX, Math.min(1, dt * 10));

    const targetScale = 0.88 + focus * 0.14 + hoverAmount.current * 0.025;
    g.scale.setScalar(THREE.MathUtils.lerp(g.scale.x, targetScale, Math.min(1, dt * 10)));
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    // Ignore clicks that were actually drags
    if (scrollRef.current.dragging) return;
    const distFromCenter = Math.abs(index - scrollRef.current.current);
    if (distFromCenter > 0.35) {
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
    if (e.uv) {
      pointerLocal.current.set(e.uv.x, e.uv.y);
    }
  };

  return (
    <group
      ref={groupRef}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onPointerMove={handlePointerMove}
    >
      {/* Matte charcoal museum frame */}
      <RoundedBox args={[outerW, outerH, 0.12]} radius={0.028} smoothness={4} position={[0, 0, -0.065]}>
        <meshStandardMaterial color="#1f1b18" roughness={0.82} metalness={0.06} />
      </RoundedBox>

      {/* Warm parchment paper mat */}
      <RoundedBox args={[matW, matH, 0.025]} radius={0.012} smoothness={4} position={[0, 0, -0.008]}>
        <meshStandardMaterial color="#ede4d5" roughness={0.92} metalness={0} />
      </RoundedBox>

      {/* Textured velocity-reactive artwork plane */}
      <Suspense
        fallback={
          <mesh position={[0, 0, 0.012]}>
            <planeGeometry args={[FRAME_W, FRAME_H]} />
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

      {/* Subtle warm gallery rail highlight on top edge of frame */}
      <mesh position={[0, outerH / 2 + 0.008, -0.02]}>
        <boxGeometry args={[outerW * 0.42, 0.012, 0.012]} />
        <meshStandardMaterial color="#e8aa5c" emissive="#d98a36" emissiveIntensity={hovered ? 0.9 : 0.35} roughness={0.5} />
      </mesh>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  Custom GLSL Shader Plane (Velocity Bend + Object-Cover Top + Spotlight)   */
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
          uVelocity: { value: 0 },
          uHover: { value: 0 },
          uFocus: { value: 0 },
          uPointer: { value: new THREE.Vector2(0.5, 0.65) },
        },
      }),
    [texture, imgAspect],
  );

  useEffect(() => () => material.dispose(), [material]);

  useFrame(() => {
    const s = scrollRef.current;
    const focus = THREE.MathUtils.clamp(1 - Math.abs(index - s.current) * 0.9, 0, 1);
    material.uniforms.uVelocity.value = s.velocity;
    material.uniforms.uHover.value = hoverAmount.current;
    material.uniforms.uFocus.value = focus;
    material.uniforms.uPointer.value.copy(pointerLocal.current);
  });

  return (
    <mesh position={[0, 0, 0.014]} material={material}>
      <planeGeometry args={[FRAME_W, FRAME_H, 24, 16]} />
    </mesh>
  );
}
