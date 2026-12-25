"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Gamepad2, X } from "lucide-react";
import type { LandmarkId } from "../landmarks";
import ColorWheelGame from "./ColorWheelGame";
import MailTossGame from "./MailTossGame";
import ProjectGuessGame from "./ProjectGuessGame";
import TechMatchGame from "./TechMatchGame";
import TrophyClimbGame from "./TrophyClimbGame";
import type { TotemGameDefinition } from "./types";

/**
 * Central registry of playable mini-games mapped by LandmarkId.
 * All 5 island totems are wired here without changing Playground's core logic.
 */
export const TOTEM_GAMES: Partial<Record<LandmarkId, TotemGameDefinition>> = {
  projects: {
    landmarkId: "projects",
    title: "Tebak Karya",
    subtitle: "Guess the build: identify 5 of Diayu's real projects from zoomed-in artwork & clues.",
    accentColor: "#f2a65a",
    Component: ProjectGuessGame,
  },
  tech: {
    landmarkId: "tech",
    title: "Cari Pasangan",
    subtitle: "Find the pairs: flip cards and match all 6 tools from Diayu's stack.",
    accentColor: "#6fb7d8",
    Component: TechMatchGame,
  },
  design: {
    landmarkId: "design",
    title: "Warna Batik",
    subtitle: "Batik colours: memorize each shade during the countdown, then recreate it on the wheel.",
    accentColor: "#e47a8c",
    Component: ColorWheelGame,
  },
  awards: {
    landmarkId: "awards",
    title: "Panjat Pinang",
    subtitle: "Like the Independence Day pole climb: time your taps to stack 8 blocks up to the golden prize.",
    accentColor: "#e8c35a",
    Component: TrophyClimbGame,
  },
  contact: {
    landmarkId: "contact",
    title: "Kirim Surat",
    subtitle: "Send a letter: pull back and release to lob envelopes into the moving post box.",
    accentColor: "#8ccf8a",
    Component: MailTossGame,
  },
};

interface TotemGameModalProps {
  landmarkId: LandmarkId | null;
  reducedMotion: boolean;
  onWin: (landmarkId: LandmarkId, summary: string) => void;
  onClose: () => void;
}

/**
 * Roblox-styled modal shell hosting whichever totem mini-game is currently active.
 */
export default function TotemGameModal({
  landmarkId,
  reducedMotion,
  onWin,
  onClose,
}: TotemGameModalProps) {
  const game = landmarkId ? TOTEM_GAMES[landmarkId] : undefined;

  useEffect(() => {
    if (!game) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [game, onClose]);

  const GameComponent = game?.Component;

  return (
    <AnimatePresence>
      {game && GameComponent && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="totem-game-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 grid place-items-center bg-black/65 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-[#191b1d] p-5 text-white shadow-lifted sm:p-6"
          >
            {/* Header */}
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
              <div className="min-w-0">
                <p
                  className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em]"
                  style={{ color: game.accentColor }}
                >
                  <Gamepad2 className="size-3.5" aria-hidden />
                  Totem Mini-Game
                </p>
                <h2 id="totem-game-title" className="mt-1 font-display text-2xl leading-tight text-white">
                  {game.title}
                </h2>
                <p className="mt-0.5 text-xs text-white/65">{game.subtitle}</p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close mini-game"
                className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg border border-white/12 bg-white/5 text-white/75 transition-colors hover:bg-white/12 hover:text-white"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            {/* Active Totem Mini-Game Board */}
            <GameComponent
              reducedMotion={reducedMotion}
              onWin={(summary) => onWin(game.landmarkId, summary)}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
