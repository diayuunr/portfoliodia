"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ArrowRight, Check, Eye, EyeOff, RotateCcw, Sparkles } from "lucide-react";
import type { TotemGameProps } from "./types";

interface HslColor {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 20..80
}

interface ColorRound {
  name: string;
  target: HslColor;
}

const TOTAL_ROUNDS = 5;
const MEMORIZE_SECONDS = 3;
const PASS_AVG_PCT = 70;
const WHEEL_SIZE = 216;
const WHEEL_RADIUS = WHEEL_SIZE / 2;

const ROUND_NAMES = [
  "Warm Studio Shade",
  "Coastal Tint",
  "Editorial Accent",
  "Pastel Tone",
  "Signature Palette",
] as const;

/** Converts HSL (h: 0..360, s: 0..100, l: 0..100) to sRGB [0..255] for perceptual scoring. */
function hslToRgb({ h, s, l }: HslColor): [number, number, number] {
  const sn = s / 100;
  const ln = l / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

/** Formats an HSL color as CSS `hsl(...)`. */
function toCssHsl({ h, s, l }: HslColor): string {
  return `hsl(${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%)`;
}

/** Formats an HSL color as uppercase `#RRGGBB` hex for the reveal comparison. */
function toHex(color: HslColor): string {
  const [r, g, b] = hslToRgb(color);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

/**
 * Computes a human-friendly 0..100% color accuracy score using weighted redmean RGB distance
 * (closer to human color perception than raw Euclidean RGB).
 */
function computeColorAccuracy(target: HslColor, guess: HslColor): number {
  const [r1, g1, b1] = hslToRgb(target);
  const [r2, g2, b2] = hslToRgb(guess);
  const rMean = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  const dist = Math.sqrt(
    (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db,
  );
  // Max weighted redmean distance is ~764.8; curve gently so close matches feel rewarding
  const normalized = Math.max(0, 1 - dist / 460);
  return Math.round(normalized * 100);
}

/** Generates 5 distinct, vivid-to-pastel colors across the spectrum for each game session. */
function buildRounds(): ColorRound[] {
  const baseHue = Math.floor(Math.random() * 360);
  return ROUND_NAMES.map((name, idx) => {
    const h = (baseHue + idx * 71 + Math.floor(Math.random() * 28)) % 360;
    const s = 48 + Math.floor(Math.random() * 44); // 48..91%
    const l = 34 + Math.floor(Math.random() * 34); // 34..67%
    return { name, target: { h, s, l } };
  });
}

function scoreLabel(pct: number): string {
  if (pct >= 93) return "Designer Eye!";
  if (pct >= 82) return "Spot On!";
  if (pct >= 70) return "Great Match!";
  if (pct >= 50) return "Close Enough!";
  return "Tricky Shade!";
}

/**
 * Totem Mini-Game #3 (Design Corner): Color Memory.
 * 1. Stare at a target color for a 3-second countdown.
 * 2. The target color vanishes—recreate it from memory on the interactive HSL color wheel
 *    + lightness slider.
 * 3. Lock in to see Target vs Your Memory side-by-side and earn a 0–100% accuracy score.
 */
export default function ColorWheelGame({ onWin }: TotemGameProps) {
  const [rounds, setRounds] = useState<ColorRound[]>(() => buildRounds());
  const [roundIdx, setRoundIdx] = useState<number>(0);
  const [phase, setPhase] = useState<"memorize" | "match" | "reveal" | "done">("memorize");
  const [countdown, setCountdown] = useState<number>(MEMORIZE_SECONDS);
  const [guess, setGuess] = useState<HslColor>({ h: 180, s: 60, l: 50 });
  const [scores, setScores] = useState<number[]>([]);
  const wheelRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef<boolean>(false);

  const current = rounds[roundIdx];
  const lastScore = scores[roundIdx] ?? null;

  // Countdown timer during the "memorize" phase
  useEffect(() => {
    if (phase !== "memorize") return;
    if (countdown <= 0) {
      setPhase("match");
      return;
    }
    const id = window.setTimeout(() => {
      setCountdown((c) => c - 1);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [phase, countdown]);

  const restart = useCallback(() => {
    setRounds(buildRounds());
    setRoundIdx(0);
    setPhase("memorize");
    setCountdown(MEMORIZE_SECONDS);
    setGuess({ h: 180, s: 60, l: 50 });
    setScores([]);
  }, []);

  /** Converts pointer coordinates on the circular wheel into HSL hue (angle) and saturation (radius). */
  const updateWheelFromPointer = useCallback((clientX: number, clientY: number) => {
    const el = wheelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.min(Math.hypot(dx, dy), rect.width / 2);
    const sat = Math.round((dist / (rect.width / 2)) * 100);
    // Conic gradient starts at 12 o'clock (0 deg = top = red) going clockwise
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;
    setGuess((prev) => ({ ...prev, h: deg % 360, s: sat }));
  }, []);

  const handleWheelPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (phase !== "match") return;
    draggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
    updateWheelFromPointer(e.clientX, e.clientY);
  };

  const handleWheelPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || phase !== "match") return;
    updateWheelFromPointer(e.clientX, e.clientY);
  };

  const handleWheelPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleLockColor = () => {
    if (!current || phase !== "match") return;
    const pct = computeColorAccuracy(current.target, guess);
    setScores((prev) => {
      const next = [...prev];
      next[roundIdx] = pct;
      return next;
    });
    setPhase("reveal");
  };

  const handleNext = () => {
    if (roundIdx + 1 >= rounds.length) {
      const avg = Math.round(scores.reduce((a, b) => a + b, 0) / rounds.length);
      setPhase("done");
      if (avg >= PASS_AVG_PCT) {
        onWin(`Avg accuracy ${avg}%`);
      }
      return;
    }
    setRoundIdx((i) => i + 1);
    setGuess({ h: Math.floor(Math.random() * 360), s: 50, l: 50 });
    setCountdown(MEMORIZE_SECONDS);
    setPhase("memorize");
  };

  if (!current) return null;

  // Final summary screen
  if (phase === "done") {
    const avg = Math.round(scores.reduce((a, b) => a + b, 0) / Math.max(1, scores.length));
    const passed = avg >= PASS_AVG_PCT;
    return (
      <div
        className={`rounded-xl border p-5 text-center ${
          passed ? "border-[#00b06f]/55 bg-[#00b06f]/15" : "border-white/15 bg-white/6"
        }`}
      >
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#00d687]">
          {passed ? "Design Corner Mastered! ★" : "Good Practice!"}
        </p>
        <p className="mt-2 font-display text-4xl font-semibold text-white">
          {avg}% <span className="text-base font-normal text-white/55">avg accuracy</span>
        </p>

        {/* Mini color swatch recap of all 5 rounds */}
        <div className="mt-4 flex items-center justify-center gap-2">
          {rounds.map((r, i) => (
            <div key={r.name} className="flex flex-col items-center gap-1">
              <span
                className="size-8 rounded-md border border-white/20 shadow-xs"
                style={{ backgroundColor: toCssHsl(r.target) }}
              />
              <span className="font-mono text-[10px] text-white/75">{scores[i] ?? 0}%</span>
            </div>
          ))}
        </div>

        <p className="mt-3 text-xs leading-relaxed text-white/75 sm:text-sm">
          {passed
            ? "Sharp color memory! Your Design Corner Mastery Star is now unlocked on the leaderboard."
            : `Reach at least ${PASS_AVG_PCT}% average accuracy to unlock the Design Corner Mastery Star.`}
        </p>

        <button
          type="button"
          onClick={restart}
          className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#00b06f] px-5 py-2.5 text-sm font-bold text-white shadow-[0_4px_0_#007d4f] transition-all hover:bg-[#00c27a] active:translate-y-0.5"
        >
          <RotateCcw className="size-4" aria-hidden />
          Play Again
        </button>
      </div>
    );
  }

  // Compute picker handle position on the circular wheel
  const handleRad = ((guess.h - 90) * Math.PI) / 180;
  const handleDist = (guess.s / 100) * (WHEEL_RADIUS - 6);
  const handleX = WHEEL_RADIUS + Math.cos(handleRad) * handleDist;
  const handleY = WHEEL_RADIUS + Math.sin(handleRad) * handleDist;
  const avgSoFar =
    scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;

  return (
    <div>
      {/* Compact Stats Bar */}
      <div className="mb-3.5 flex items-center justify-between gap-2 rounded-xl bg-white/6 px-3.5 py-2 font-mono text-xs">
        <div className="flex items-center gap-4">
          <span>
            <span className="text-white/55">Round </span>
            <strong className="text-white">
              {roundIdx + 1}/{rounds.length}
            </strong>
          </span>
          {avgSoFar !== null && (
            <span>
              <span className="text-white/55">Avg </span>
              <strong className="text-[#00d687]">{avgSoFar}%</strong>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={restart}
          aria-label="Restart Color Memory"
          className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[11px] font-medium text-white/80 transition-colors hover:bg-white/12 hover:text-white"
        >
          <RotateCcw className="size-3" aria-hidden />
          Reset
        </button>
      </div>

      {/* ---------------- PHASE 1: MEMORIZE TARGET COLOR WITH COUNTDOWN ---------------- */}
      {phase === "memorize" && (
        <div className="flex flex-col items-center">
          <div
            className="relative flex h-[230px] w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-white/20 shadow-inner transition-colors duration-300"
            style={{ backgroundColor: toCssHsl(current.target) }}
          >
            <span className="rounded-full bg-black/55 px-3.5 py-1.5 font-mono text-xs font-semibold text-white backdrop-blur-sm">
              <Eye className="mr-1.5 inline size-3.5" aria-hidden />
              Memorize this color · {countdown}s
            </span>
            <span className="mt-3 font-display text-5xl font-bold text-white drop-shadow-[0_4px_14px_rgba(0,0,0,0.45)]">
              {countdown}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setPhase("match")}
            className="mt-3.5 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/20 bg-white/8 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/15"
          >
            <EyeOff className="size-3.5" aria-hidden />
            I&apos;m Ready — Hide &amp; Match Now
          </button>
        </div>
      )}

      {/* ---------------- PHASE 2: RECREATE FROM MEMORY ON COLOR WHEEL ---------------- */}
      {phase === "match" && (
        <div className="flex flex-col items-center">
          <p className="mb-2.5 text-center text-xs text-white/75">
            Drag the color wheel &amp; brightness slider to recreate the shade from memory.
          </p>

          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-6">
            {/* Interactive 360° Hue + Saturation Color Wheel */}
            <div
              ref={wheelRef}
              role="application"
              aria-label="Color wheel picker. Drag to choose hue and saturation."
              onPointerDown={handleWheelPointerDown}
              onPointerMove={handleWheelPointerMove}
              onPointerUp={handleWheelPointerUp}
              onPointerCancel={handleWheelPointerUp}
              style={{
                width: WHEEL_SIZE,
                height: WHEEL_SIZE,
                touchAction: "none",
                background:
                  "radial-gradient(circle, hsl(0 0% 50%) 0%, transparent 72%), conic-gradient(from 0deg, hsl(0 100% 50%), hsl(60 100% 50%), hsl(120 100% 50%), hsl(180 100% 50%), hsl(240 100% 50%), hsl(300 100% 50%), hsl(360 100% 50%))",
              }}
              className="relative shrink-0 cursor-crosshair select-none rounded-full border-2 border-white/25 shadow-lifted"
            >
              {/* Picker thumb reticle */}
              <span
                aria-hidden
                style={{
                  left: handleX,
                  top: handleY,
                  backgroundColor: toCssHsl(guess),
                }}
                className="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_2px_10px_rgba(0,0,0,0.65)]"
              />
            </div>

            {/* Live Swatch + Lightness Slider + Lock In Button */}
            <div className="flex w-full max-w-[200px] flex-col items-center gap-3">
              <div
                className="flex h-20 w-full items-end justify-between rounded-xl border border-white/20 p-2.5 shadow-inner"
                style={{ backgroundColor: toCssHsl(guess) }}
              >
                <span className="rounded bg-black/50 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                  Your Pick
                </span>
                <span className="rounded bg-black/50 px-1.5 py-0.5 font-mono text-[10px] text-white/90">
                  {toHex(guess)}
                </span>
              </div>

              <label className="w-full">
                <span className="mb-1 flex justify-between font-mono text-[10px] uppercase tracking-wider text-white/70">
                  <span>Brightness</span>
                  <span>{Math.round(guess.l)}%</span>
                </span>
                <input
                  type="range"
                  min={18}
                  max={82}
                  value={Math.round(guess.l)}
                  onChange={(e) => setGuess((prev) => ({ ...prev, l: Number(e.target.value) }))}
                  className="h-2 w-full cursor-pointer appearance-none rounded-full bg-linear-to-r from-[#222] via-[#888] to-[#eee] accent-[#00b06f]"
                />
              </label>

              <button
                type="button"
                onClick={handleLockColor}
                className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#00b06f] px-4 text-sm font-bold text-white shadow-[0_4px_0_#007d4f] transition-all hover:bg-[#00c27a] active:translate-y-0.5"
              >
                <Check className="size-4 stroke-[2.5]" aria-hidden />
                Lock In Color
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- PHASE 3: SIDE-BY-SIDE REVEAL & ACCURACY ---------------- */}
      {phase === "reveal" && lastScore !== null && (
        <div className="space-y-3.5">
          {/* Split Target vs Your Memory Comparison */}
          <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-white/20">
            <div
              className="flex h-36 flex-col justify-between p-3"
              style={{ backgroundColor: toCssHsl(current.target) }}
            >
              <span className="self-start rounded bg-black/55 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-white">
                Target
              </span>
              <span className="self-start rounded bg-black/55 px-2 py-0.5 font-mono text-[11px] text-white">
                {toHex(current.target)}
              </span>
            </div>
            <div
              className="flex h-36 flex-col justify-between p-3"
              style={{ backgroundColor: toCssHsl(guess) }}
            >
              <span className="self-end rounded bg-black/55 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-white">
                Your Memory
              </span>
              <span className="self-end rounded bg-black/55 px-2 py-0.5 font-mono text-[11px] text-white">
                {toHex(guess)}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-start justify-between gap-2.5 rounded-xl border border-white/12 bg-white/6 px-4 py-3 sm:flex-row sm:items-center">
            <div>
              <p className="flex items-center gap-1.5 text-sm font-bold text-[#00d687]">
                {lastScore >= 82 && <Sparkles className="size-4" aria-hidden />}
                {lastScore}% Match · {scoreLabel(lastScore)}
              </p>
              <p className="text-xs text-white/65">{current.name}</p>
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#00b06f] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#00c27a]"
            >
              {roundIdx + 1 >= rounds.length ? "See Final Score" : "Next Color"}
              <ArrowRight className="size-3.5" aria-hidden />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
