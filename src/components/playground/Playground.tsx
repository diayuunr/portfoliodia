"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, ArrowUpRight, Award, Check, ChevronDown, ChevronUp, Dices, Eye, Gamepad2, HelpCircle, LogOut, MapPin, Play, Sparkles, Star, Video, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { PlaygroundCanvas, type PlayInput, type PlayerState } from "@/components/three";
import { useMediaQuery, usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import { BOARD_TILES, CHANCE_CARDS, getNearestTileIndex, type BoardTile, type ChanceCard } from "./board";
import TotemGameModal, { TOTEM_GAMES } from "./games/TotemGameModal";
import { LANDMARKS, getLandmark, type LandmarkId } from "./landmarks";

const KEY_MAP: Record<string, string> = {
  KeyW: "up", ArrowUp: "up",
  KeyS: "down", ArrowDown: "down",
  KeyA: "left", ArrowLeft: "left",
  KeyD: "right", ArrowRight: "right",
  KeyQ: "camLeft", KeyE: "camRight",
  ShiftLeft: "run", ShiftRight: "run",
  Space: "jump",
};

/**
 * Full-screen 3D Yogyakarta Monopoly City playground centered around Tugu Jogja.
 * Hybrid movement: freely stroll & jump around the city streets (WASD / joystick),
 * or click Roll Dice to stroll clockwise around the 16-tile Monopoly loop and collect
 * Title Deeds by winning mini-games at 5 iconic Jogja properties.
 */
export default function Playground() {
  const reducedMotion = usePrefersReducedMotion();
  const touch = useMediaQuery("(pointer: coarse)");

  const input = useRef<PlayInput>({
    keys: new Set(),
    joy: { x: 0, y: 0 },
    jump: false,
    autoWalkQueue: [],
    camYaw: Math.PI / 2,
    camPitch: 0.46,
    camDist: 11.2,
  });
  // Spawn at Tile 0 (Titik Nol · START), facing West down Jl. Malioboro
  const player = useRef<PlayerState>({ x: 9.6, z: 9.6, yaw: -Math.PI / 2 });

  const [started, setStarted] = useState(false);
  const [pov, setPov] = useState<"third" | "first">("third");
  const [helpOpen, setHelpOpen] = useState(true);
  const [discovered, setDiscovered] = useState<ReadonlySet<LandmarkId>>(new Set());
  const [mastered, setMastered] = useState<ReadonlySet<LandmarkId>>(new Set());
  const [activeGame, setActiveGame] = useState<LandmarkId | null>(null);
  const [near, setNear] = useState<LandmarkId | null>(null);
  const [dismissed, setDismissed] = useState<LandmarkId | null>(null);
  const [celebrated, setCelebrated] = useState(false);

  // Monopoly Dice Roll & Kejutan / Landmark Toast state
  const [rolling, setRolling] = useState(false);
  const [diceValue, setDiceValue] = useState<number | null>(null);
  const [chanceCard, setChanceCard] = useState<ChanceCard | null>(null);
  const [stopToast, setStopToast] = useState<BoardTile | null>(null);
  const [passGoBanner, setPassGoBanner] = useState(false);
  const diceTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const passGoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (diceTimerRef.current !== null) window.clearInterval(diceTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (passGoTimerRef.current !== null) window.clearTimeout(passGoTimerRef.current);
    };
  }, []);

  const start = useCallback(() => {
    setStarted(true);
    setHelpOpen(false);
  }, []);

  /** Rolls a 1–6 die and queues a clockwise Monopoly stroll around Yogyakarta. */
  const rollDice = useCallback(() => {
    if (!started || helpOpen || activeGame !== null || rolling) return;

    setChanceCard(null);
    setStopToast(null);
    setDismissed(null);
    setRolling(true);

    const finalRoll = 1 + Math.floor(Math.random() * 6);
    const finishRoll = () => {
      setDiceValue(finalRoll);
      setRolling(false);

      const p = player.current;
      const curIdx = getNearestTileIndex(p.x, p.z);
      const waypoints: number[] = [];
      let passedStart = false;
      for (let step = 1; step <= finalRoll; step++) {
        const nextIdx = (curIdx + step) % BOARD_TILES.length;
        if (nextIdx === 0 && curIdx !== 0) passedStart = true;
        waypoints.push(nextIdx);
      }
      input.current.autoWalkQueue = waypoints;

      if (passedStart) {
        setPassGoBanner(true);
        if (passGoTimerRef.current !== null) window.clearTimeout(passGoTimerRef.current);
        passGoTimerRef.current = window.setTimeout(() => setPassGoBanner(false), 2600);
      }
    };

    if (reducedMotion) {
      finishRoll();
      return;
    }

    let ticks = 0;
    if (diceTimerRef.current !== null) window.clearInterval(diceTimerRef.current);
    diceTimerRef.current = window.setInterval(() => {
      ticks += 1;
      setDiceValue(1 + Math.floor(Math.random() * 6));
      if (ticks >= 7) {
        if (diceTimerRef.current !== null) window.clearInterval(diceTimerRef.current);
        diceTimerRef.current = null;
        finishRoll();
      }
    }, 55);
  }, [started, helpOpen, activeGame, rolling, reducedMotion]);

  const handleTileArrive = useCallback((tileIndex: number) => {
    const tile = BOARD_TILES[tileIndex];
    if (!tile) return;

    if (tile.kind === "chance") {
      const card = CHANCE_CARDS[Math.floor(Math.random() * CHANCE_CARDS.length)];
      setChanceCard(card);
      setStopToast(null);
    } else if (tile.kind === "corner" || tile.kind === "stop") {
      setStopToast(tile);
      setChanceCard(null);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setStopToast(null), 5000);
    }
  }, []);

  // Keyboard: WASD / Arrows to walk, Shift to run, Space to jump, Escape to close dialogs.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea")) return;
      const k = KEY_MAP[e.code];
      if (k) {
        if (k !== "run") e.preventDefault();
        input.current.keys.add(k);
      }
      if (e.code === "KeyV" && started && !helpOpen && activeGame === null) {
        setPov((prev) => (prev === "third" ? "first" : "third"));
      }
      if (e.code === "KeyR" && !e.repeat && started && !helpOpen && activeGame === null) {
        e.preventDefault();
        rollDice();
      }
      if (e.key === "Escape") {
        if (chanceCard) setChanceCard(null);
        else if (stopToast) setStopToast(null);
        else if (helpOpen && started) setHelpOpen(false);
        else if (near) setDismissed(near);
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = KEY_MAP[e.code];
      if (k) input.current.keys.delete(k);
    };
    const clear = () => {
      input.current.keys.clear();
      input.current.jump = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
  }, [helpOpen, started, near, activeGame, chanceCard, stopToast, rollDice]);

  // Freeze movement while the start/help modal or a totem mini-game is open.
  useEffect(() => {
    if (helpOpen || activeGame !== null) {
      input.current.keys.clear();
      input.current.jump = false;
      if (input.current.autoWalkQueue) input.current.autoWalkQueue.length = 0;
    }
  }, [helpOpen, activeGame]);

  const handleGameWin = useCallback((id: LandmarkId) => {
    setMastered((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
  }, []);

  const onNear = useCallback((id: LandmarkId | null) => {
    setNear(id);
    if (id) setDiscovered((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
    else setDismissed(null);
  }, []);

  const total = LANDMARKS.length;
  const allFound = discovered.size === total;
  const showCard = started && near !== null && dismissed !== near && activeGame === null;
  const card = near ? getLandmark(near) : null;
  const cardGame = card ? TOTEM_GAMES[card.id] : undefined;
  const showCelebration = started && allFound && !celebrated && !showCard && activeGame === null;

  return (
    <div className="fixed inset-0 select-none overflow-hidden bg-[#6cb8ff] text-white">
      <h1 className="sr-only">Playground: explore Diayu&apos;s 3D Yogyakarta Monopoly City around Tugu Jogja</h1>

      <div className="absolute inset-0">
        <PlaygroundCanvas
          className="size-full"
          input={input}
          player={player}
          started={started}
          discovered={discovered}
          mastered={mastered}
          pov={pov}
          onNear={onNear}
          onTileArrive={handleTileArrive}
          reducedMotion={reducedMotion}
        />
      </div>

      {/* Top-Left HUD Bar (Leave, Roll Dice, POV, Controls, Deeds Counter) */}
      <div className="absolute left-3 top-3 z-30 flex flex-wrap items-center gap-2 sm:left-4 sm:top-4">
        <Link
          href="/"
          className="inline-flex h-10 items-center gap-2 rounded-full border border-white/15 bg-[#191b1d]/85 px-3.5 text-xs font-semibold text-white shadow-lifted backdrop-blur-md transition-colors hover:bg-[#2b2e33] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00b06f] sm:px-4 sm:text-sm"
        >
          <LogOut className="size-4" aria-hidden />
          <span>Leave</span>
        </Link>

        {started && (
          <>
            <button
              type="button"
              onClick={rollDice}
              disabled={rolling || activeGame !== null}
              aria-label="Roll Monopoly dice to stroll around Yogyakarta"
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-[#ffd166]/45 bg-[#00b06f] px-4 text-xs font-bold text-white shadow-[0_3px_0_#007d4f] transition-all hover:bg-[#00c27a] active:translate-y-0.5 disabled:opacity-70 sm:text-sm"
            >
              <Dices className={`size-4 ${rolling && !reducedMotion ? "animate-spin" : ""}`} aria-hidden />
              <span>{rolling ? "Rolling..." : diceValue ? `Roll (${diceValue})` : "Roll Dice"}</span>
            </button>

            <button
              type="button"
              onClick={() => setPov((prev) => (prev === "third" ? "first" : "third"))}
              aria-label={`Switch camera view (currently ${pov === "third" ? "3rd person" : "1st person"})`}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-[#191b1d]/85 px-3 font-mono text-xs font-semibold text-white shadow-lifted backdrop-blur-md transition-colors hover:bg-[#2b2e33] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00b06f]"
            >
              {pov === "first" ? (
                <Eye className="size-4 text-[#00d687]" aria-hidden />
              ) : (
                <Video className="size-4 text-white/80" aria-hidden />
              )}
              <span className="hidden sm:inline">{pov === "first" ? "1st POV" : "3rd POV"}</span>
            </button>

            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="Show controls"
              className="grid size-10 cursor-pointer place-items-center rounded-full border border-white/15 bg-[#191b1d]/85 text-white shadow-lifted backdrop-blur-md transition-colors hover:bg-[#2b2e33] focus-visible:outline-2 focus-visible:outline-[#00b06f]"
            >
              <HelpCircle className="size-4" aria-hidden />
            </button>

            <div
              aria-live="polite"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/15 bg-[#191b1d]/85 px-3.5 font-mono text-xs font-semibold text-white shadow-lifted backdrop-blur-md"
            >
              <Award className="size-4 text-[#ffd166]" aria-hidden />
              <span>
                {mastered.size}/{total}
              </span>
              <span className="hidden text-white/60 sm:inline">Deeds</span>
            </div>
          </>
        )}
      </div>

      {/* Passed Titik Nol · GO Banner */}
      <AnimatePresence>
        {passGoBanner && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="pointer-events-none absolute left-1/2 top-16 z-30 -translate-x-1/2 rounded-full border border-[#00d687]/50 bg-[#191b1d]/92 px-4 py-1.5 font-mono text-xs font-bold text-[#00e08f] shadow-lifted backdrop-blur-md"
          >
            ★ Passed Titik Nol · GO! Another lap around Tugu Jogja!
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top-Right Monopoly Deeds Leaderboard + Square Jogja Minimap */}
      {started && (
        <RobloxLeaderboard discovered={discovered} mastered={mastered} player={player} compact={touch} />
      )}

      {/* Centered Bottom Monopoly Title Deed Card (with Property Color Header + Mini-Game CTA) */}
      <AnimatePresence>
        {showCard && card && (
          <motion.section
            key={card.id}
            aria-live="polite"
            aria-labelledby={`card-${card.id}`}
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: reducedMotion ? 0.1 : 0.26, ease: [0.22, 1, 0.36, 1] }}
            className={`absolute left-1/2 z-20 w-[min(660px,calc(100vw-1.5rem))] -translate-x-1/2 overflow-hidden overflow-y-auto rounded-xl border border-white/15 bg-[#191b1d]/94 text-white shadow-[0_24px_60px_-14px_rgba(0,0,0,0.85)] backdrop-blur-xl ${
              touch ? "top-16 max-h-[46svh]" : "bottom-5 max-h-[54svh]"
            }`}
          >
            {/* Authentic Monopoly Property Color Band */}
            <div className="h-2.5 w-full" style={{ backgroundColor: card.color }} />
            <div className="p-4 sm:p-5">
            {/* Header Row */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em]" style={{ color: card.color }}>
                  <span>{card.name} · {card.eyebrow}</span>
                  {mastered.has(card.id) && (
                    <span className="rounded bg-[#ffd166]/20 px-1.5 py-0.5 text-[9px] text-[#ffd166]">
                      OWNED ★
                    </span>
                  )}
                </p>
                <h2 id={`card-${card.id}`} className="mt-0.5 font-display text-xl leading-tight text-white sm:text-2xl">
                  {card.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDismissed(card.id)}
                aria-label="Close property deed dialog"
                className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg border border-white/12 bg-white/5 text-white/75 transition-colors hover:bg-white/12 hover:text-white focus-visible:outline-2 focus-visible:outline-[#00b06f]"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            {/* Prominent Mini-Game Banner RIGHT AT THE TOP so it is unmissable */}
            {cardGame && (
              <div className="mt-3.5 flex flex-col items-start justify-between gap-3 rounded-xl border border-[#00b06f]/55 bg-[#00b06f]/15 px-4 py-3 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#00b06f] text-white shadow-sm">
                    <Gamepad2 className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#00e08f]">
                      {mastered.has(card.id) ? "Mini-Game Mastered ★" : "Playable Mini-Game"}
                    </p>
                    <p className="text-sm font-bold text-white">{cardGame.title}</p>
                    <p className="text-xs text-white/75">{cardGame.subtitle}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveGame(card.id)}
                  className="inline-flex h-10 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#00b06f] px-5 text-sm font-bold text-white shadow-[0_4px_0_#007d4f] transition-all hover:bg-[#00c27a] active:translate-y-0.5 sm:w-auto"
                >
                  <Play className="size-4 fill-current" aria-hidden />
                  {mastered.has(card.id) ? "Play Again" : "Play Now"}
                </button>
              </div>
            )}

            {/* Clean 2-Column Content Layout on Desktop */}
            <div className="mt-3.5 grid gap-4 border-t border-white/10 pt-3.5 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
              <div>
                <p className="text-xs leading-relaxed text-white/75 sm:text-sm">{card.blurb}</p>
                {card.link && (
                  <a
                    href={card.link.href}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/8 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/15 sm:text-sm"
                  >
                    {card.link.label} <ArrowUpRight className="size-4" aria-hidden />
                  </a>
                )}
              </div>

              <ul className="space-y-1.5">
                {card.items.map((item) => (
                  <li key={item.label} className="flex gap-2 text-xs sm:text-sm">
                    <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-[2px]" style={{ background: card.color }} />
                    <span className="min-w-0">
                      {item.href ? (
                        <a
                          href={item.href}
                          target={item.href.startsWith("http") ? "_blank" : undefined}
                          rel="noopener noreferrer"
                          className="break-words font-medium text-white underline decoration-white/35 underline-offset-2 hover:decoration-current"
                        >
                          {item.label}
                        </a>
                      ) : (
                        <span className="font-medium text-white">{item.label}</span>
                      )}
                      {item.detail && <span className="ml-1.5 text-[11px] text-white/55">· {item.detail}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Kartu Kejutan (Monopoly Chance Card Popup) */}
      <AnimatePresence>
        {chanceCard && !showCard && activeGame === null && (
          <motion.div
            role="dialog"
            aria-label="Kartu Kejutan"
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            className="absolute bottom-6 left-1/2 z-20 w-[min(420px,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-xl border border-[#f59e0b]/55 bg-[#191b1d]/95 text-white shadow-lifted backdrop-blur-xl"
          >
            <div className="flex items-center justify-between bg-[#f59e0b] px-4 py-2 text-[#1c1917]">
              <span className="flex items-center gap-1.5 font-mono text-[11px] font-extrabold uppercase tracking-wider">
                <Sparkles className="size-3.5" aria-hidden />
                Kartu Kejutan · {chanceCard.badge}
              </span>
              <button
                type="button"
                onClick={() => setChanceCard(null)}
                aria-label="Close Chance card"
                className="cursor-pointer rounded p-0.5 hover:bg-black/10"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <div className="p-4">
              <h3 className="font-display text-lg text-white">{chanceCard.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-white/80 sm:text-sm">{chanceCard.body}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Jogja City Stop / Corner Landmark Toast */}
      <AnimatePresence>
        {stopToast && !showCard && !chanceCard && activeGame === null && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="absolute bottom-6 left-1/2 z-20 flex w-[min(440px,calc(100vw-2rem))] -translate-x-1/2 items-start justify-between gap-3 rounded-xl border border-white/15 bg-[#191b1d]/92 px-4 py-3 text-white shadow-lifted backdrop-blur-xl"
          >
            <div className="flex items-start gap-2.5">
              <span
                className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg text-white"
                style={{ backgroundColor: stopToast.color }}
              >
                <MapPin className="size-4" aria-hidden />
              </span>
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider" style={{ color: stopToast.color }}>
                  {stopToast.tag} · Yogyakarta Stop
                </p>
                <p className="text-sm font-bold text-white">{stopToast.name}</p>
                <p className="mt-0.5 text-xs text-white/75">{stopToast.flavor}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setStopToast(null)}
              aria-label="Dismiss stop info"
              className="shrink-0 cursor-pointer rounded p-1 text-white/60 hover:bg-white/10 hover:text-white"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* All Properties Visited Banner */}
      <AnimatePresence>
        {showCelebration && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="absolute inset-x-3 top-16 z-20 mx-auto max-w-md rounded-xl border border-[#00b06f]/50 bg-[#191b1d]/94 p-5 text-center text-white shadow-lifted backdrop-blur-xl sm:top-5"
          >
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#00d687]">
              All {total}/{total} Jogja Properties Discovered!
            </p>
            <h2 className="mt-1 font-display text-2xl">GG! You toured all of Yogyakarta!</h2>
            <p className="mt-2 text-sm text-white/75">Thanks for strolling around Tugu Jogja. Want to visit the projects gallery next?</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Link
                href="/projects"
                className="rounded-lg bg-[#00b06f] px-4 py-2 text-sm font-bold text-white hover:bg-[#00c27a]"
              >
                Open Gallery
              </Link>
              <button
                type="button"
                onClick={() => setCelebrated(true)}
                className="cursor-pointer rounded-lg border border-white/20 px-4 py-2 text-sm text-white hover:bg-white/10"
              >
                Keep playing
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Touch Controls: Bottom-Left Thumbstick + Bottom-Right Roblox Jump Button */}
      {started && touch && !helpOpen && activeGame === null && (
        <>
          <Joystick input={input} />
          <MobileJumpButton input={input} />
        </>
      )}

      {/* Active Totem Mini-Game Modal */}
      <TotemGameModal
        landmarkId={activeGame}
        reducedMotion={reducedMotion}
        onWin={handleGameWin}
        onClose={() => setActiveGame(null)}
      />

      {/* Roblox Experience Start / Controls Modal */}
      <AnimatePresence>
        {helpOpen && (
          <motion.div
            className="absolute inset-0 z-40 grid place-items-center bg-black/50 p-4 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="play-help-title"
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 12, opacity: 0 }}
              transition={{ duration: reducedMotion ? 0.1 : 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-md rounded-2xl border border-white/15 bg-[#191b1d]/95 p-6 text-white shadow-lifted sm:p-7"
            >
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ffd166]">
                Yogyakarta 3D Monopoly City
              </p>
              <h2 id="play-help-title" className="mt-1.5 font-display text-3xl leading-tight">
                Stroll Around Tugu Jogja!
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-white/75">
                Walk freely down Jogja&apos;s Monopoly streets or tap{" "}
                <strong className="text-white">Roll Dice</strong> to hop clockwise around{" "}
                <strong className="text-white">Tugu Jogja</strong>. Win mini-games at all{" "}
                <strong className="text-white">{total} landmarks</strong> to claim every Title Deed!
              </p>

              <div className="mt-5 grid gap-2.5 rounded-xl bg-white/6 p-4 text-sm">
                {touch ? (
                  <>
                    <p className="flex items-center gap-3">
                      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-white/40">
                        <span className="size-3 rounded-full bg-white/85" />
                      </span>
                      Drag the left thumbstick to walk &amp; run
                    </p>
                    <p className="flex items-center gap-3">
                      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full border border-white/30 bg-white/10">
                        <ArrowUp className="size-4" />
                      </span>
                      Tap the right Jump button to hop around
                    </p>
                    <p className="flex items-center gap-3">
                      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full border border-white/30 bg-white/10">
                        <Video className="size-4" />
                      </span>
                      Drag screen to rotate POV · Tap POV button for 1st/3rd person
                    </p>
                  </>
                ) : (
                  <>
                    <p className="flex items-center gap-3">
                      <span className="flex gap-1" aria-hidden>
                        {["W", "A", "S", "D"].map((k) => (
                          <kbd key={k} className="grid size-7 place-items-center rounded-md border border-white/25 bg-white/10 font-mono text-xs">
                            {k}
                          </kbd>
                        ))}
                      </span>
                      or arrow keys to move
                    </p>
                    <p className="flex items-center gap-3">
                      <kbd className="rounded-md border border-white/25 bg-white/10 px-2.5 py-1 font-mono text-xs">Space</kbd>
                      jump · <kbd className="rounded-md border border-white/25 bg-white/10 px-2 py-1 font-mono text-xs">Shift</kbd> run
                    </p>
                    <p className="flex items-center gap-3">
                      <kbd className="rounded-md border border-white/25 bg-white/10 px-2 py-1 font-mono text-xs">R</kbd>
                      roll Monopoly dice · <kbd className="rounded-md border border-white/25 bg-white/10 px-2 py-1 font-mono text-xs">Drag / Q E</kbd> rotate POV · <kbd className="rounded-md border border-white/25 bg-white/10 px-2 py-1 font-mono text-xs">V</kbd> 1st/3rd POV
                    </p>
                  </>
                )}
              </div>

              <button
                type="button"
                autoFocus
                onClick={start}
                className="mt-6 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#00b06f] px-6 text-base font-bold text-white shadow-[0_5px_0_#007d4f] transition-all hover:bg-[#00c27a] active:translate-y-0.5 active:shadow-[0_2px_0_#007d4f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <Play className="size-5 fill-current" aria-hidden />
                {started ? "Resume Game" : "Play"}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Classic Roblox Top-Right Collapsible Leaderboard + Minimap                */
/* -------------------------------------------------------------------------- */

function RobloxLeaderboard({
  discovered,
  mastered,
  player,
  compact,
}: {
  discovered: ReadonlySet<LandmarkId>;
  mastered: ReadonlySet<LandmarkId>;
  player: RefObject<PlayerState>;
  compact: boolean;
}) {
  const dot = useRef<SVGGElement>(null);
  const [listOpen, setListOpen] = useState(!compact);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const p = player.current;
      if (dot.current && p) {
        dot.current.setAttribute("transform", `translate(${p.x} ${p.z}) rotate(${(-p.yaw * 180) / Math.PI + 180})`);
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [player]);

  return (
    <aside
      aria-label="Yogyakarta Monopoly properties leaderboard"
      className="absolute right-3 top-3 z-30 w-[196px] overflow-hidden rounded-md border border-white/12 bg-[#191b1d]/82 text-white shadow-lifted backdrop-blur-md sm:right-4 sm:top-4 sm:w-[224px]"
    >
      <button
        type="button"
        onClick={() => setListOpen((v) => !v)}
        aria-expanded={listOpen}
        className="flex w-full cursor-pointer items-center justify-between border-b border-white/10 px-3 py-2 text-left text-xs font-semibold text-white/90 hover:bg-white/5"
      >
        <span>Jogja Properties</span>
        {listOpen ? <ChevronUp className="size-3.5 text-white/60" /> : <ChevronDown className="size-3.5 text-white/60" />}
      </button>

      {listOpen && (
        <div className="p-2.5">
          {/* Top-down Square Yogyakarta Monopoly Minimap centered on Tugu Jogja */}
          <div className="mb-2 flex justify-center">
            <svg viewBox="-13.5 -13.5 27 27" className="size-[72px] shrink-0" role="img" aria-label="Yogyakarta Monopoly city minimap">
              <rect x="-12.8" y="-12.8" width="25.6" height="25.6" rx="1.6" fill="#4a2e1d" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="0.6" />
              <rect x="-12" y="-12" width="24" height="24" rx="0.8" fill="#58b354" />
              {/* Perimeter Monopoly street track */}
              <rect x="-9.6" y="-9.6" width="19.2" height="19.2" fill="none" stroke="#f3ead8" strokeWidth="3.6" />
              {/* 4 Radial boulevards to Tugu Jogja */}
              <line x1="0" y1="-7.8" x2="0" y2="7.8" stroke="#555c66" strokeWidth="1.5" />
              <line x1="-7.8" y1="0" x2="7.8" y2="0" stroke="#555c66" strokeWidth="1.5" />
              {/* Center Tugu Jogja Roundabout */}
              <circle r="2.6" fill="#474d57" />
              <circle r="1.25" fill="#ffd166" stroke="#ffffff" strokeWidth="0.45" />
              {/* 5 Playable Property Tiles */}
              {LANDMARKS.map((l) => (
                <rect
                  key={l.id}
                  x={l.position[0] - 1.5}
                  y={l.position[1] - 1.5}
                  width="3"
                  height="3"
                  rx="0.5"
                  fill={mastered.has(l.id) ? "#ffd166" : discovered.has(l.id) ? l.color : "#191b1d"}
                  stroke={l.color}
                  strokeWidth="0.65"
                />
              ))}
              <g ref={dot}>
                <path d="M0 -2.1 L1.5 1.4 L0 0.65 L-1.5 1.4 Z" fill="#ffffff" stroke="#191b1d" strokeWidth="0.4" />
              </g>
            </svg>
          </div>

          <ul className="space-y-1 text-xs">
            {LANDMARKS.map((l) => {
              const found = discovered.has(l.id);
              const isMastered = mastered.has(l.id);
              return (
                <li
                  key={l.id}
                  className={`flex items-center justify-between rounded-[4px] px-2 py-1 ${
                    found ? "bg-white/8 text-white" : "text-white/55"
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span
                      className="size-2 shrink-0 rounded-[2px]"
                      style={{ background: l.color, opacity: found ? 1 : 0.45 }}
                      aria-hidden
                    />
                    <span className="truncate">{found ? l.name : "???"}</span>
                  </span>
                  {isMastered ? (
                    <Star className="size-3.5 shrink-0 fill-[#ffd166] text-[#ffd166]" aria-label="Mastered" />
                  ) : found ? (
                    <Check className="size-3.5 shrink-0 text-[#00d687]" strokeWidth={3} aria-hidden />
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </aside>
  );
}

/* -------------------------------------------------------------------------- */
/*  Mobile Roblox Controls (Bottom-Left Thumbstick + Bottom-Right Jump)       */
/* -------------------------------------------------------------------------- */

const JOY_R = 46;

function Joystick({ input }: { input: RefObject<PlayInput> }) {
  const knob = useRef<HTMLDivElement>(null);
  const origin = useRef<{ x: number; y: number; id: number } | null>(null);

  const set = (dx: number, dy: number) => {
    const len = Math.hypot(dx, dy);
    const k = len > JOY_R ? JOY_R / len : 1;
    const x = dx * k;
    const y = dy * k;
    if (knob.current) knob.current.style.transform = `translate(${x}px, ${y}px)`;
    if (input.current) input.current.joy = { x: x / JOY_R, y: -y / JOY_R };
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    origin.current = { x: r.left + r.width / 2, y: r.top + r.height / 2, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
    set(e.clientX - origin.current.x, e.clientY - origin.current.y);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const o = origin.current;
    if (!o || o.id !== e.pointerId) return;
    set(e.clientX - o.x, e.clientY - o.y);
  };
  const up = () => {
    origin.current = null;
    set(0, 0);
  };

  useEffect(() => () => {
    if (input.current) input.current.joy = { x: 0, y: 0 };
  }, [input]);

  return (
    <div
      role="application"
      aria-label="Movement thumbstick"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      className="absolute bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-5 z-30 grid size-32 touch-none place-items-center rounded-full border-2 border-white/30 bg-[#191b1d]/45 backdrop-blur-sm"
    >
      <div
        ref={knob}
        className="size-14 rounded-full border border-white/40 bg-white/85 shadow-lifted transition-transform duration-75"
      />
    </div>
  );
}

function MobileJumpButton({ input }: { input: RefObject<PlayInput> }) {
  const [pressed, setPressed] = useState(false);

  const setJump = (val: boolean) => {
    setPressed(val);
    if (input.current) input.current.jump = val;
  };

  useEffect(() => () => {
    if (input.current) input.current.jump = false;
  }, [input]);

  return (
    <button
      type="button"
      aria-label="Jump"
      onPointerDown={(e) => {
        e.preventDefault();
        setJump(true);
      }}
      onPointerUp={() => setJump(false)}
      onPointerLeave={() => setJump(false)}
      onPointerCancel={() => setJump(false)}
      className={`absolute bottom-[max(6.25rem,calc(env(safe-area-inset-bottom)+5rem))] right-5 z-30 grid size-16 touch-none place-items-center rounded-full border-2 backdrop-blur-sm transition-transform ${
        pressed
          ? "scale-95 border-[#00d687] bg-[#00b06f]/85 text-white"
          : "border-white/35 bg-[#191b1d]/55 text-white/90"
      }`}
    >
      <ArrowUp className="size-7 stroke-[2.5]" aria-hidden />
    </button>
  );
}
