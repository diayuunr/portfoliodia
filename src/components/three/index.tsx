"use client";

/**
 * Client-only entry points for every Three.js / R3F component.
 *
 * `next/dynamic` with `ssr: false` must be called from a Client Component in the
 * App Router, which is why this file is marked "use client". Server pages can
 * import from here freely; three.js is split into its own chunk and only
 * downloaded in the browser:
 *
 *   import { HeroCanvas } from "@/components/three";
 *   <HeroCanvas className="absolute inset-0" />
 *
 * To add a new scene, create a default-exported component in this folder and
 * register it below the same way. Never import those files statically from
 * outside this folder.
 */
import dynamic from "next/dynamic";
import SceneFallback from "./SceneFallback";

/** Generic canvas: wrap your own R3F children (which must also be loaded dynamically). */
export const SceneCanvas = dynamic(() => import("./SceneCanvas"), {
  ssr: false,
  loading: () => <SceneFallback />,
});

/** Home hero: lantern-lit room with the interactive avatar. */
export const HeroCanvas = dynamic(() => import("./HeroStage"), {
  ssr: false,
  loading: () => <SceneFallback label="Lighting the lantern…" />,
});

/** About section: the studio desk diorama with camera shots per chapter. */
export const DeskCanvas = dynamic(() => import("./DeskStage"), {
  ssr: false,
  loading: () => <SceneFallback label="Setting up the desk…" />,
});

/** Home Gallery CTA: full-screen 3D grand double doors diorama. */
export const DoorsCanvas = dynamic(() => import("./DoorsStage"), {
  ssr: false,
  loading: () => <SceneFallback label="Preparing the gallery doors…" />,
});

/** Projects page: interactive 3D curved WebGL gallery. */
export const GalleryCanvas = dynamic(() => import("./GalleryStage"), {
  ssr: false,
  loading: () => <SceneFallback label="Hanging the exhibition…" />,
});

/** Playground page: the floating-island mini-game. Only /playground imports this. */
export const PlaygroundCanvas = dynamic(() => import("./PlaygroundStage"), {
  ssr: false,
  loading: () => <SceneFallback label="Raising the island…" />,
});

export { SceneFallback };
export type { SceneCanvasProps } from "./SceneCanvas";
export type { HeroStageProps } from "./HeroStage";
export type { DeskStageProps } from "./DeskStage";
export type { DoorsStageProps } from "./DoorsStage";
export type { GalleryStageProps } from "./GalleryStage";
export type { GalleryGesture } from "./GalleryScene";
export type { Insets } from "./StudioDesk";
export type { PlaygroundStageProps } from "./PlaygroundStage";
export type { PlayInput, PlayerState } from "./PlaygroundWorld";
