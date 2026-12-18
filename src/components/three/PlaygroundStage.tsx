"use client";

import SceneCanvas from "./SceneCanvas";
import PlaygroundWorld, { type PlaygroundWorldProps } from "./PlaygroundWorld";

export type PlaygroundStageProps = PlaygroundWorldProps & { className?: string };

/** Full-screen canvas for the /playground mini-game. */
export default function PlaygroundStage({ className, ...world }: PlaygroundStageProps) {
  return (
    <SceneCanvas className={className} camera={{ position: [0, 14, 23], fov: 45, near: 0.1, far: 300 }}>
      <PlaygroundWorld {...world} />
    </SceneCanvas>
  );
}
