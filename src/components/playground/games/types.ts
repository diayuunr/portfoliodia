import type { ComponentType } from "react";
import type { LandmarkId } from "../landmarks";

export interface TotemGameProps {
  /** Called when the player completes/wins the mini-game. */
  onWin: (summary: string) => void;
  /** Respects user's reduced-motion preference. */
  reducedMotion: boolean;
}

export interface TotemGameDefinition {
  landmarkId: LandmarkId;
  title: string;
  subtitle: string;
  accentColor: string;
  Component: ComponentType<TotemGameProps>;
}
