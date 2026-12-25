"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw, Sparkles, Trophy } from "lucide-react";
import type { TotemGameProps } from "./types";

interface BlockLayer {
  left: number; // 0..100 percentage of arena width
  width: number; // percentage of arena width
  color: string;
}

const TARGET_FLOORS = 8;
const BASE_WIDTH = 44; // percentage
const PERFECT_TOLERANCE = 2.6; // percentage tolerance for a "PERFECT!" snap

const OBBY_COLORS = [
  "#4eb34a",
  "#4da3ff",
  "#f0a94b",
  "#e47a8c",
  "#9b7bf5",
  "#2ec4b6",
  "#ff8c42",
  "#ffd166",
] as const;

const INITIAL_BASE: BlockLayer = {
  left: (100 - BASE_WIDTH) / 2,
  width: BASE_WIDTH,
  color: "#6b7280",
};

/**
 * Totem Mini-Game #4 (Trophy Stand): Trophy Climb.
 * A snappy Roblox-inspired obby tower-stacking climb! Time your tap / Spacebar press
 * to land moving studded blocks on top of the previous platform and climb 8 floors
 * to claim the Golden Trophy at the summit.
 */
export default function TrophyClimbGame({ onWin, reducedMotion }: TotemGameProps) {
  const [stack, setStack] = useState<BlockLayer[]>([INITIAL_BASE]);
  const [status, setStatus] = useState<"playing" | "won" | "lost">("playing");
  const [perfectCount, setPerfectCount] = useState<number>(0);
  const [flashText, setFlashText] = useState<string | null>(null);
  const [moverX, setMoverX] = useState<number>(8);

  const moverRef = useRef<{ x: number; dir: 1 | -1; width: number }>({
    x: 8,
    dir: 1,
    width: BASE_WIDTH,
  });
  const flashTimerRef = useRef<number | null>(null);

  const floorsClimbed = stack.length - 1;
  const activeColor = OBBY_COLORS[floorsClimbed % OBBY_COLORS.length];

  const triggerFlash = useCallback((msg: string) => {
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    setFlashText(msg);
    flashTimerRef.current = window.setTimeout(() => setFlashText(null), 700);
  }, []);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  // Smooth 60fps horizontal gliding for the active platform block
  useEffect(() => {
    if (status !== "playing") return;
    let rafId = 0;
    let lastTime = performance.now();

    const speed = 52 + floorsClimbed * 8.5; // % per second, ramps gently each floor

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const m = moverRef.current;
      let nextX = m.x + m.dir * speed * dt;
      const maxLeft = 100 - m.width;

      if (nextX >= maxLeft) {
        nextX = maxLeft;
        m.dir = -1;
      } else if (nextX <= 0) {
        nextX = 0;
        m.dir = 1;
      }

      m.x = nextX;
      setMoverX(nextX);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [status, floorsClimbed]);

  const restart = useCallback(() => {
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    moverRef.current = { x: 8, dir: 1, width: BASE_WIDTH };
    setMoverX(8);
    setStack([INITIAL_BASE]);
    setStatus("playing");
    setPerfectCount(0);
    setFlashText(null);
  }, []);

  const handleDrop = useCallback(() => {
    if (status !== "playing") return;
    const prev = stack[stack.length - 1];
    const m = moverRef.current;

    const delta = Math.abs(m.x - prev.left);
    let nextLeft: number;
    let nextWidth: number;
    let isPerfect = false;

    if (delta <= PERFECT_TOLERANCE) {
      // Snap cleanly to previous block on a Perfect alignment!
      nextLeft = prev.left;
      nextWidth = prev.width;
      isPerfect = true;
    } else {
      const overlapStart = Math.max(prev.left, m.x);
      const overlapEnd = Math.min(prev.left + prev.width, m.x + m.width);
      const overlap = overlapEnd - overlapStart;

      if (overlap < 4) {
        setStatus("lost");
        triggerFlash("Missed!");
        return;
      }
      nextLeft = overlapStart;
      nextWidth = overlap;
    }

    const placed: BlockLayer = { left: nextLeft, width: nextWidth, color: activeColor };
    const nextStack = [...stack, placed];
    setStack(nextStack);

    const nextPerfect = isPerfect ? perfectCount + 1 : perfectCount;
    if (isPerfect) {
      setPerfectCount(nextPerfect);
      triggerFlash("PERFECT! +★");
    }

    if (nextStack.length - 1 >= TARGET_FLOORS) {
      setStatus("won");
      onWin(`Climbed ${TARGET_FLOORS} floors · ${nextPerfect} perfects`);
      return;
    }

    // Prepare next gliding block with the surviving width
    const spawnLeft = nextStack.length % 2 === 0 ? 0 : 100 - nextWidth;
    moverRef.current = {
      x: spawnLeft,
      dir: spawnLeft === 0 ? 1 : -1,
      width: nextWidth,
    };
    setMoverX(spawnLeft);
  }, [status, stack, activeColor, perfectCount, onWin, triggerFlash]);

  // Allow pressing Space or Enter to drop the block cleanly on desktop
  useEffect(() => {
    if (status !== "playing") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "Space" || e.code === "Enter") {
        // Don't hijack Space/Enter when the user focused an action button like Reset or Close
        const targetEl = e.target instanceof HTMLElement ? e.target : null;
        if (targetEl?.closest("button") && !targetEl.closest("[data-drop-trigger]")) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        handleDrop();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [status, handleDrop]);

  const topBlock = stack[stack.length - 1];
  const rowHeight = 24;
  const arenaHeight = (TARGET_FLOORS + 2) * rowHeight + 28;

  return (
    <div>
      {/* Compact Roblox-style stats strip */}
      <div className="mb-3.5 flex items-center justify-between gap-2 rounded-xl bg-white/6 px-3.5 py-2 font-mono text-xs">
        <div className="flex items-center gap-4">
          <span>
            <span className="text-white/55">Floor </span>
            <strong className="text-[#ffd166]">
              {floorsClimbed}/{TARGET_FLOORS}
            </strong>
          </span>
          <span>
            <span className="text-white/55">Perfects </span>
            <strong className="text-[#00d687]">{perfectCount}</strong>
          </span>
        </div>

        <button
          type="button"
          onClick={restart}
          aria-label="Restart Trophy Climb"
          className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[11px] font-medium text-white/80 transition-colors hover:bg-white/12 hover:text-white"
        >
          <RotateCcw className="size-3" aria-hidden />
          Reset
        </button>
      </div>

      {/* Interactive Sky Obby Tower Stage */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Tap or press Space to drop the moving obby block"
        onClick={status === "playing" ? handleDrop : undefined}
        style={{ height: arenaHeight }}
        className="relative w-full cursor-pointer select-none overflow-hidden rounded-xl border border-white/15 bg-linear-to-b from-[#2b588f] via-[#4d8cd6] to-[#8cc8ff] shadow-inner"
      >
        {/* Summit Golden Trophy Goal Line */}
        <div
          style={{ bottom: (TARGET_FLOORS + 1) * rowHeight + 8 }}
          className="pointer-events-none absolute inset-x-3 flex items-center justify-between border-b border-dashed border-[#ffd166]/70 pb-1"
        >
          <span className="font-mono text-[9px] font-bold uppercase tracking-widest text-[#ffe89e]">
            Summit · Floor {TARGET_FLOORS}
          </span>
          <Trophy
            className={`size-5 ${reducedMotion ? "" : "transition-transform duration-300"} ${
              status === "won" ? "scale-125 text-[#ffd166]" : "text-[#ffd166]/90"
            }`}
            aria-hidden
          />
        </div>

        {/* Floating Feedback Flash ("PERFECT! +★" or "Missed!") */}
        {flashText && (
          <div className="pointer-events-none absolute left-1/2 top-9 z-20 -translate-x-1/2 rounded-full bg-black/70 px-3 py-1 font-mono text-xs font-bold text-[#ffd166] backdrop-blur-xs">
            {flashText}
          </div>
        )}

        {/* Stacked Obby Platforms */}
        {stack.map((layer, idx) => (
          <div
            key={idx}
            style={{
              left: `${layer.left}%`,
              width: `${layer.width}%`,
              bottom: idx * rowHeight + 6,
              height: rowHeight - 3,
              backgroundColor: layer.color,
            }}
            className="absolute rounded-[3px] border border-black/25 shadow-[inset_0_3px_0_rgba(255,255,255,0.32),0_3px_6px_rgba(0,0,0,0.28)]"
          />
        ))}

        {/* Mini Burgundy-Beret Avatar standing on top of the current highest block */}
        <div
          style={{
            left: `${topBlock.left + topBlock.width / 2}%`,
            bottom: stack.length * rowHeight + 4,
          }}
          className={`pointer-events-none absolute z-10 -translate-x-1/2 ${
            reducedMotion ? "" : "transition-all duration-150"
          }`}
          aria-hidden
        >
          <div className="flex flex-col items-center">
            <span className="block h-1.5 w-4 rounded-t-full bg-[#5f1d28]" />
            <span className="block size-2.5 rounded-[2px] bg-[#f2d3be]" />
            <span className="block h-2 w-2.5 rounded-[1px] bg-[#5c1a25]" />
          </div>
        </div>

        {/* Currently Gliding Obby Block */}
        {status === "playing" && (
          <div
            style={{
              left: `${moverX}%`,
              width: `${topBlock.width}%`,
              bottom: stack.length * rowHeight + 6,
              height: rowHeight - 3,
              backgroundColor: activeColor,
            }}
            className="absolute rounded-[3px] border-2 border-white/75 shadow-[inset_0_3px_0_rgba(255,255,255,0.4),0_6px_14px_rgba(0,0,0,0.35)]"
          />
        )}
      </div>

      {/* Bottom Action / Result Strip */}
      {status === "playing" ? (
        <button
          type="button"
          data-drop-trigger
          onClick={handleDrop}
          className="mt-3.5 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#00b06f] px-5 text-sm font-bold text-white shadow-[0_4px_0_#007d4f] transition-all hover:bg-[#00c27a] active:translate-y-0.5"
        >
          Drop Block (Tap / Space)
        </button>
      ) : (
        <div
          className={`mt-3.5 flex flex-col items-center justify-between gap-2.5 rounded-xl border px-4 py-3 text-center sm:flex-row sm:text-left ${
            status === "won"
              ? "border-[#00b06f]/55 bg-[#00b06f]/15"
              : "border-white/15 bg-white/8"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {status === "won" ? (
              <Sparkles className="size-5 shrink-0 text-[#ffd166]" aria-hidden />
            ) : (
              <Trophy className="size-5 shrink-0 text-white/55" aria-hidden />
            )}
            <div>
              <p className="text-sm font-bold text-white">
                {status === "won" ? "Trophy Stand Mastered! ★" : `Fell on Floor ${floorsClimbed + 1}!`}
              </p>
              <p className="text-xs text-white/75">
                {status === "won"
                  ? `Reached the summit with ${perfectCount} perfect landings!`
                  : "Align the moving block over the tower to keep climbing."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={restart}
            className="shrink-0 cursor-pointer rounded-lg bg-[#00b06f] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#00c27a]"
          >
            {status === "won" ? "Climb Again" : "Try Again"}
          </button>
        </div>
      )}
    </div>
  );
}
