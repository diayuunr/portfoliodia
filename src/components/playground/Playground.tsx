"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Check, HelpCircle, LogOut, X } from "lucide-react";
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
};

export default function Playground() {
  const reducedMotion = usePrefersReducedMotion();
  const touch = useMediaQuery("(pointer: coarse)");

  const input = useRef<PlayInput>({ keys: new Set(), joy: { x: 0, y: 0 } });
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

  // Keyboard: movement keys feed the input set; Enter starts.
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
    const clear = () => input.current.keys.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
  }, [helpOpen, started, near]);

  // Freeze movement while the help card is open.
  useEffect(() => {
    if (helpOpen) input.current.keys.clear();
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
    <div className="fixed inset-0 select-none overflow-hidden bg-[#2b2440] text-foreground">
      <h1 className="sr-only">Playground: explore the floating island</h1>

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

      {/* Exit — always visible */}
      <Link
        href="/"
        className="absolute right-4 top-4 z-30 inline-flex items-center gap-2 rounded-full bg-cream px-4 py-2.5 text-sm font-semibold text-ink shadow-lifted ring-2 ring-ink/10 transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lantern sm:right-6 sm:top-6"
      >
        <LogOut className="size-4" aria-hidden />
        Exit to Portfolio
      </Link>

      {/* HUD */}
      {started && (
        <Hud
          discovered={discovered}
          player={player}
          onHelp={() => setHelpOpen(true)}
          compact={touch}
        />
      )}

      {/* Landmark card */}
      <AnimatePresence>
        {showCard && card && (
          <motion.section
            key={card.id}
            aria-live="polite"
            aria-labelledby={`card-${card.id}`}
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: reducedMotion ? 0.1 : 0.35, ease: [0.22, 1, 0.36, 1] }}
            className={`absolute z-20 overflow-y-auto rounded-2xl border border-white/10 bg-[#1b1512]/92 p-5 text-cream shadow-lifted backdrop-blur-xl ${
              touch
                ? "inset-x-3 top-[10.75rem] max-h-[32svh]"
                : "bottom-6 right-6 max-h-[70svh] w-[380px]"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em]" style={{ color: card.color }}>
                {card.eyebrow}
              </p>
              <button
                type="button"
                onClick={() => setDismissed(card.id)}
                aria-label="Close card"
                className="-m-1 grid size-8 place-items-center rounded-full text-cream/70 hover:bg-white/10 hover:text-cream focus-visible:outline-2 focus-visible:outline-lantern"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <h2 id={`card-${card.id}`} className="mt-1 font-display text-2xl leading-tight">
              {card.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-cream/75">{card.blurb}</p>
            <ul className="mt-4 space-y-2.5">
              {card.items.map((item) => (
                <li key={item.label} className="flex gap-3 text-sm">
                  <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full" style={{ background: card.color }} />
                  <span className="min-w-0">
                    {item.href ? (
                      <a
                        href={item.href}
                        target={item.href.startsWith("http") ? "_blank" : undefined}
                        rel="noopener noreferrer"
                        className="break-words font-medium text-cream underline decoration-white/30 underline-offset-2 hover:decoration-current"
                      >
                        {item.label}
                      </a>
                    ) : (
                      <span className="font-medium text-cream">{item.label}</span>
                    )}
                    {item.detail && <span className="block text-xs text-cream/60">{item.detail}</span>}
                  </span>
                </li>
              ))}
            </ul>
            {card.link && (
              <a
                href={card.link.href}
                className="mt-5 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold text-ink transition-transform hover:-translate-y-0.5"
                style={{ background: card.color }}
              >
                {card.link.label} <ArrowUpRight className="size-4" aria-hidden />
              </a>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {/* All found */}
      <AnimatePresence>
        {showCelebration && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="absolute inset-x-3 top-[4.5rem] z-20 mx-auto max-w-md rounded-2xl border border-lantern/40 bg-[#1b1512]/92 p-5 text-center text-cream shadow-lantern backdrop-blur-xl sm:top-6"
          >
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-lantern">
              {total}/{total} discovered
            </p>
            <h2 className="mt-1 font-display text-2xl">You explored the whole island!</h2>
            <p className="mt-2 text-sm text-cream/75">Thanks for playing. Want to see the work up close?</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Link href="/projects" className="rounded-full bg-lantern px-4 py-2 text-sm font-semibold text-ink">
                Walk the gallery
              </Link>
              <button
                type="button"
                onClick={() => setCelebrated(true)}
                className="rounded-full border border-white/20 px-4 py-2 text-sm text-cream hover:bg-white/10"
              >
                Keep wandering
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Touch joystick */}
      {started && touch && !helpOpen && <Joystick input={input} />}

      {/* Instructions */}
      <AnimatePresence>
        {helpOpen && (
          <motion.div
            className="absolute inset-0 z-40 grid place-items-center bg-[#140f0c]/55 p-4 backdrop-blur-[2px]"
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
              transition={{ duration: reducedMotion ? 0.1 : 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-md rounded-3xl border border-white/10 bg-[#1b1512]/95 p-6 text-cream shadow-lifted sm:p-8"
            >
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-lantern">Playground</p>
              <h2 id="play-help-title" className="mt-2 font-display text-3xl leading-tight">
                Welcome to my floating island
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-cream/75">
                Walk up to the <strong className="text-cream">{total} glowing landmarks</strong> to uncover my projects,
                tech stack, a design fun fact, awards and how to reach me.
              </p>

              <div className="mt-6 grid gap-3 rounded-2xl bg-white/5 p-4 text-sm">
                {touch ? (
                  <p className="flex items-center gap-3">
                    <span aria-hidden className="grid size-10 place-items-center rounded-full border-2 border-cream/40">
                      <span className="size-4 rounded-full bg-cream/80" />
                    </span>
                    Drag the joystick in the bottom-left corner to walk. Push it all the way to run.
                  </p>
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
                      <kbd className="rounded-md border border-white/25 bg-white/10 px-2 py-1 font-mono text-xs">Shift</kbd>
                      hold to run
                    </p>
                  </>
                )}
                <p className="flex items-center gap-3">
                  <span aria-hidden className="grid size-7 place-items-center rounded-full bg-lantern/20 text-lantern">
                    <Check className="size-4" />
                  </span>
                  Your progress shows in the top-left corner.
                </p>
              </div>

              <button
                type="button"
                autoFocus
                onClick={start}
                className="mt-6 w-full rounded-full bg-lantern px-6 py-3 font-semibold text-ink shadow-lantern transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream"
              >
                {started ? "Back to exploring" : "Start exploring"}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function Hud({
  discovered,
  player,
  onHelp,
  compact,
}: {
  discovered: ReadonlySet<LandmarkId>;
  player: RefObject<PlayerState>;
  onHelp: () => void;
  compact: boolean;
}) {
  const dot = useRef<SVGGElement>(null);
  const [listOpen, setListOpen] = useState(!compact);

  // Minimap player marker follows the shared player state.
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

  const total = LANDMARKS.length;

  return (
    <div className="absolute left-3 top-3 z-30 flex flex-col items-start gap-2 sm:left-6 sm:top-6 sm:flex-row">
      <div className="rounded-2xl border border-white/10 bg-[#1b1512]/85 p-3 text-cream shadow-soft backdrop-blur-md">
        <div className="flex items-center gap-3">
          <svg viewBox="-13.5 -13.5 27 27" className="size-16 shrink-0 sm:size-20" role="img" aria-label="Island minimap">
            <circle r="13" fill="#93b86a" stroke="#efe3cf" strokeWidth="0.6" />
            <circle r="7.4" fill="none" stroke="#e9d2a4" strokeWidth="1.4" />
            {LANDMARKS.map((l) => (
              <circle
                key={l.id}
                cx={l.position[0]}
                cy={l.position[1]}
                r={discovered.has(l.id) ? 1.5 : 1.2}
                fill={discovered.has(l.id) ? l.color : "#1b1512"}
                stroke={l.color}
                strokeWidth="0.6"
              />
            ))}
            <g ref={dot}>
              <path d="M0 -1.8 L1.3 1.3 L0 0.6 L-1.3 1.3 Z" fill="#fffaf2" stroke="#1b1512" strokeWidth="0.3" />
            </g>
          </svg>

          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-cream/60">Discovered</p>
            <p className="font-display text-2xl leading-none" aria-live="polite">
              {discovered.size}
              <span className="text-cream/50">/{total}</span>
              <span className="sr-only"> landmarks</span>
            </p>
            <div className="mt-2 flex gap-1" aria-hidden>
              {LANDMARKS.map((l) => (
                <span
                  key={l.id}
                  className="h-1.5 w-4 rounded-full transition-colors"
                  style={{ background: discovered.has(l.id) ? l.color : "rgba(255,255,255,0.15)" }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setListOpen((v) => !v)}
              aria-expanded={listOpen}
              className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-cream/60 underline-offset-2 hover:text-cream hover:underline"
            >
              {listOpen ? "Hide list" : "Show list"}
            </button>
          </div>
        </div>

        {listOpen && (
          <ul className="mt-3 space-y-1.5 border-t border-white/10 pt-3 text-sm">
            {LANDMARKS.map((l) => {
              const found = discovered.has(l.id);
              return (
                <li key={l.id} className={`flex items-center gap-2 ${found ? "text-cream" : "text-cream/50"}`}>
                  <span
                    className="grid size-4 place-items-center rounded-full border"
                    style={{ borderColor: l.color, background: found ? l.color : "transparent" }}
                    aria-hidden
                  >
                    {found && <Check className="size-3 text-ink" strokeWidth={3} />}
                  </span>
                  {found ? l.name : "???"}
                  <span className="sr-only">{found ? "found" : "not found yet"}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <button
        type="button"
        onClick={onHelp}
        aria-label="Show controls"
        className="grid size-10 place-items-center rounded-full border border-white/10 bg-[#1b1512]/85 text-cream shadow-soft backdrop-blur-md hover:text-lantern focus-visible:outline-2 focus-visible:outline-lantern"
      >
        <HelpCircle className="size-5" aria-hidden />
      </button>
    </div>
  );
}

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
      aria-label="Movement joystick"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      className="absolute bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-6 z-30 grid size-32 touch-none place-items-center rounded-full border-2 border-cream/30 bg-[#1b1512]/45 backdrop-blur-sm"
    >
      <div
        ref={knob}
        className="size-14 rounded-full bg-cream/90 shadow-lifted ring-4 ring-lantern/40 transition-transform duration-75"
      />
    </div>
  );
}
