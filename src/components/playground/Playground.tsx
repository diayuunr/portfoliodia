"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, ArrowUpRight, Award, Check, ChevronDown, ChevronUp, HelpCircle, LogOut, Play, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { PlaygroundCanvas, type PlayInput, type PlayerState } from "@/components/three";
import { useMediaQuery, usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import { LANDMARKS, getLandmark, type LandmarkId } from "./landmarks";

const KEY_MAP: Record<string, string> = {
  KeyW: "up", ArrowUp: "up",
  KeyS: "down", ArrowDown: "down",
  KeyA: "left", ArrowLeft: "left",
  KeyD: "right", ArrowRight: "right",
  ShiftLeft: "run", ShiftRight: "run",
  Space: "jump",
};

/**
 * Full-screen Roblox-inspired 3D interactive island playground.
 * Features a classic Roblox topbar, collapsible leaderboard, WASD + Space jump controls,
 * mobile thumbstick + jump button, and interactive landmark badge cards.
 */
export default function Playground() {
  const reducedMotion = usePrefersReducedMotion();
  const touch = useMediaQuery("(pointer: coarse)");

  const input = useRef<PlayInput>({ keys: new Set(), joy: { x: 0, y: 0 }, jump: false });
  const player = useRef<PlayerState>({ x: 0, z: 0, yaw: Math.PI });

  const [started, setStarted] = useState(false);
  const [helpOpen, setHelpOpen] = useState(true);
  const [discovered, setDiscovered] = useState<ReadonlySet<LandmarkId>>(new Set());
  const [near, setNear] = useState<LandmarkId | null>(null);
  const [dismissed, setDismissed] = useState<LandmarkId | null>(null);
  const [celebrated, setCelebrated] = useState(false);

  const start = useCallback(() => {
    setStarted(true);
    setHelpOpen(false);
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
      if (e.key === "Escape") {
        if (helpOpen && started) setHelpOpen(false);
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
  }, [helpOpen, started, near]);

  // Freeze movement while the start/help modal is open.
  useEffect(() => {
    if (helpOpen) {
      input.current.keys.clear();
      input.current.jump = false;
    }
  }, [helpOpen]);

  const onNear = useCallback((id: LandmarkId | null) => {
    setNear(id);
    if (id) setDiscovered((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
    else setDismissed(null);
  }, []);

  const total = LANDMARKS.length;
  const allFound = discovered.size === total;
  const showCard = started && near !== null && dismissed !== near;
  const card = near ? getLandmark(near) : null;
  const showCelebration = started && allFound && !celebrated && !showCard;

  return (
    <div className="fixed inset-0 select-none overflow-hidden bg-[#6cb8ff] text-white">
      <h1 className="sr-only">Playground: explore Diayu&apos;s Roblox-style 3D island</h1>

      <div className="absolute inset-0">
        <PlaygroundCanvas
          className="size-full"
          input={input}
          player={player}
          started={started}
          discovered={discovered}
          onNear={onNear}
          reducedMotion={reducedMotion}
        />
      </div>

      {/* Classic Roblox-Style Top-Left Bar (Leave, Controls, Badges Counter) */}
      <div className="absolute left-3 top-3 z-30 flex items-center gap-2 sm:left-4 sm:top-4">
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
              <Award className="size-4 text-[#00d687]" aria-hidden />
              <span>
                {discovered.size}/{total}
              </span>
              <span className="hidden text-white/60 sm:inline">Badges</span>
            </div>
          </>
        )}
      </div>

      {/* Classic Roblox-Style Top-Right Leaderboard + Minimap */}
      {started && (
        <RobloxLeaderboard discovered={discovered} player={player} compact={touch} />
      )}

      {/* Roblox-Style Landmark Dialog Card */}
      <AnimatePresence>
        {showCard && card && (
          <motion.section
            key={card.id}
            aria-live="polite"
            aria-labelledby={`card-${card.id}`}
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.98 }}
            transition={{ duration: reducedMotion ? 0.1 : 0.28, ease: [0.22, 1, 0.36, 1] }}
            className={`absolute z-20 overflow-y-auto rounded-xl border border-white/15 bg-[#191b1d]/92 p-5 text-white shadow-lifted backdrop-blur-xl ${
              touch
                ? "inset-x-3 top-16 max-h-[38svh]"
                : "bottom-6 right-6 max-h-[68svh] w-[380px]"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em]" style={{ color: card.color }}>
                Badge Unlocked · {card.eyebrow}
              </p>
              <button
                type="button"
                onClick={() => setDismissed(card.id)}
                aria-label="Close card"
                className="-m-1 grid size-8 cursor-pointer place-items-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-[#00b06f]"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <h2 id={`card-${card.id}`} className="mt-1 font-display text-2xl leading-tight text-white">
              {card.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-white/75">{card.blurb}</p>
            <ul className="mt-4 space-y-2">
              {card.items.map((item) => (
                <li key={item.label} className="flex gap-2.5 text-sm">
                  <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-[2px]" style={{ background: card.color }} />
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
                    {item.detail && <span className="block text-xs text-white/60">{item.detail}</span>}
                  </span>
                </li>
              ))}
            </ul>
            {card.link && (
              <a
                href={card.link.href}
                className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#00b06f] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[#00c27a]"
              >
                {card.link.label} <ArrowUpRight className="size-4" aria-hidden />
              </a>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {/* All Badges Collected Banner */}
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
              All {total}/{total} Badges Collected!
            </p>
            <h2 className="mt-1 font-display text-2xl">GG! You explored the whole island!</h2>
            <p className="mt-2 text-sm text-white/75">Thanks for playing. Want to check out the projects museum next?</p>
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
      {started && touch && !helpOpen && (
        <>
          <Joystick input={input} />
          <MobileJumpButton input={input} />
        </>
      )}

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
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#00d687]">
                Diayu&apos;s Studio Experience
              </p>
              <h2 id="play-help-title" className="mt-1.5 font-display text-3xl leading-tight">
                Welcome to the Island!
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-white/75">
                Walk and jump around the studded baseplate to collect all{" "}
                <strong className="text-white">{total} landmark badges</strong>.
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
  player,
  compact,
}: {
  discovered: ReadonlySet<LandmarkId>;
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
      aria-label="Island landmarks leaderboard"
      className="absolute right-3 top-3 z-30 w-[196px] overflow-hidden rounded-xl border border-white/12 bg-[#191b1d]/82 text-white shadow-lifted backdrop-blur-md sm:right-4 sm:top-4 sm:w-[220px]"
    >
      <button
        type="button"
        onClick={() => setListOpen((v) => !v)}
        aria-expanded={listOpen}
        className="flex w-full cursor-pointer items-center justify-between border-b border-white/10 px-3 py-2 text-left text-xs font-semibold text-white/90 hover:bg-white/5"
      >
        <span>Island Landmarks</span>
        {listOpen ? <ChevronUp className="size-3.5 text-white/60" /> : <ChevronDown className="size-3.5 text-white/60" />}
      </button>

      {listOpen && (
        <div className="p-2.5">
          {/* Compact top-down studded island minimap */}
          <div className="mb-2 flex justify-center">
            <svg viewBox="-13.5 -13.5 27 27" className="size-16 shrink-0" role="img" aria-label="Island minimap">
              <circle r="13" fill="#4eb34a" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="0.6" />
              <circle r="7.4" fill="none" stroke="#e5e8ec" strokeWidth="1.3" />
              <rect x="-1.6" y="-1.6" width="3.2" height="3.2" fill="#9aa1a8" />
              {LANDMARKS.map((l) => (
                <circle
                  key={l.id}
                  cx={l.position[0]}
                  cy={l.position[1]}
                  r={discovered.has(l.id) ? 1.55 : 1.2}
                  fill={discovered.has(l.id) ? l.color : "#191b1d"}
                  stroke={l.color}
                  strokeWidth="0.6"
                />
              ))}
              <g ref={dot}>
                <path d="M0 -1.9 L1.4 1.3 L0 0.6 L-1.4 1.3 Z" fill="#ffffff" stroke="#191b1d" strokeWidth="0.35" />
              </g>
            </svg>
          </div>

          <ul className="space-y-1 text-xs">
            {LANDMARKS.map((l) => {
              const found = discovered.has(l.id);
              return (
                <li
                  key={l.id}
                  className={`flex items-center justify-between rounded-md px-2 py-1 ${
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
                  {found && <Check className="size-3.5 shrink-0 text-[#00d687]" strokeWidth={3} aria-hidden />}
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
