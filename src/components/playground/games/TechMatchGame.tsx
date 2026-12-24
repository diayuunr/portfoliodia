"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw, Sparkles } from "lucide-react";
import type { TotemGameProps } from "./types";

interface TechCardDef {
  pairId: string;
  label: string;
  tag: string;
  suit: string;
  color: string;
}

interface DeckCard extends TechCardDef {
  uid: string;
  flipped: boolean;
  matched: boolean;
}

const TECH_PAIRS: readonly TechCardDef[] = [
  { pairId: "react", label: "React", tag: "UI", suit: "♠", color: "#0ea5e9" },
  { pairId: "nextjs", label: "Next.js", tag: "APP", suit: "♣", color: "#1f242c" },
  { pairId: "ts", label: "TypeScript", tag: "TS", suit: "♦", color: "#2563eb" },
  { pairId: "tailwind", label: "Tailwind", tag: "CSS", suit: "♥", color: "#0284c7" },
  { pairId: "figma", label: "Figma", tag: "UX", suit: "♦", color: "#e11d48" },
  { pairId: "three", label: "Three.js", tag: "3D", suit: "♠", color: "#d97706" },
];

/**
 * Builds a freshly shuffled 12-card deck (6 matching tech stack pairs) using Fisher-Yates.
 */
function buildShuffledDeck(): DeckCard[] {
  const raw: DeckCard[] = [];
  for (const pair of TECH_PAIRS) {
    raw.push({ ...pair, uid: `${pair.pairId}-a`, flipped: false, matched: false });
    raw.push({ ...pair, uid: `${pair.pairId}-b`, flipped: false, matched: false });
  }
  for (let i = raw.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [raw[i], raw[j]] = [raw[j], raw[i]];
  }
  return raw;
}

/**
 * Totem Mini-Game #1 (Tech Totem): Tech Stack Memory Match.
 * Features real portrait playing-card styling with a true 3D CSS `rotateY(180deg)`
 * back-to-front card flip animation.
 */
export default function TechMatchGame({ onWin, reducedMotion }: TotemGameProps) {
  const [deck, setDeck] = useState<DeckCard[]>(() => buildShuffledDeck());
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [moves, setMoves] = useState<number>(0);
  const [seconds, setSeconds] = useState<number>(0);
  const [started, setStarted] = useState<boolean>(false);
  const [won, setWon] = useState<boolean>(false);
  const [locked, setLocked] = useState<boolean>(false);
  const timerRef = useRef<number | null>(null);
  const mismatchTimerRef = useRef<number | null>(null);

  const matchedPairs = deck.filter((c) => c.matched).length / 2;

  // Live game timer
  useEffect(() => {
    if (!started || won) return;
    timerRef.current = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, [started, won]);

  useEffect(() => {
    return () => {
      if (mismatchTimerRef.current !== null) window.clearTimeout(mismatchTimerRef.current);
    };
  }, []);

  const resetGame = useCallback(() => {
    if (mismatchTimerRef.current !== null) window.clearTimeout(mismatchTimerRef.current);
    setDeck(buildShuffledDeck());
    setSelectedUids([]);
    setMoves(0);
    setSeconds(0);
    setStarted(false);
    setWon(false);
    setLocked(false);
  }, []);

  const handleCardClick = (uid: string) => {
    if (locked || won) return;
    const card = deck.find((c) => c.uid === uid);
    if (!card || card.flipped || card.matched) return;

    if (!started) setStarted(true);

    const nextDeck = deck.map((c) => (c.uid === uid ? { ...c, flipped: true } : c));
    const nextSelected = [...selectedUids, uid];
    setDeck(nextDeck);
    setSelectedUids(nextSelected);

    if (nextSelected.length < 2) return;

    const nextMoves = moves + 1;
    setMoves(nextMoves);
    setLocked(true);

    const [firstUid, secondUid] = nextSelected;
    const first = nextDeck.find((c) => c.uid === firstUid);
    const second = nextDeck.find((c) => c.uid === secondUid);

    if (first && second && first.pairId === second.pairId) {
      const matchedDeck = nextDeck.map((c) =>
        c.uid === firstUid || c.uid === secondUid ? { ...c, matched: true } : c,
      );
      setDeck(matchedDeck);
      setSelectedUids([]);
      setLocked(false);

      const allMatched = matchedDeck.every((c) => c.matched);
      if (allMatched) {
        setWon(true);
        onWin(`Cleared in ${nextMoves} moves · ${seconds}s`);
      }
    } else {
      mismatchTimerRef.current = window.setTimeout(() => {
        setDeck((prev) =>
          prev.map((c) =>
            c.uid === firstUid || c.uid === secondUid ? { ...c, flipped: false } : c,
          ),
        );
        setSelectedUids([]);
        setLocked(false);
      }, 760);
    }
  };

  return (
    <div>
      {/* Compact Roblox-style game stats bar */}
      <div className="mb-4 flex items-center justify-between gap-2 rounded-xl bg-white/6 px-3.5 py-2.5 font-mono text-xs">
        <div className="flex items-center gap-4">
          <span>
            <span className="text-white/55">Pairs </span>
            <strong className="text-[#00d687]">
              {matchedPairs}/{TECH_PAIRS.length}
            </strong>
          </span>
          <span>
            <span className="text-white/55">Moves </span>
            <strong className="text-white">{moves}</strong>
          </span>
          <span>
            <span className="text-white/55">Time </span>
            <strong className="tabular-nums text-white">{seconds}s</strong>
          </span>
        </div>

        <button
          type="button"
          onClick={resetGame}
          aria-label="Restart Tech Stack Match"
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-white/80 transition-colors hover:bg-white/12 hover:text-white"
        >
          <RotateCcw className="size-3" aria-hidden />
          Reset
        </button>
      </div>

      {/* 4x3 Playing Card Table */}
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3">
        {deck.map((card) => {
          const revealed = card.flipped || card.matched;
          return (
            <button
              key={card.uid}
              type="button"
              disabled={revealed || locked}
              onClick={() => handleCardClick(card.uid)}
              aria-label={revealed ? `${card.label} playing card` : "Face-down playing card"}
              style={{ perspective: "900px" }}
              className="group relative aspect-[3/4] w-full cursor-pointer select-none bg-transparent text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00b06f] disabled:cursor-default"
            >
              {/* 3D Flipper Container */}
              <div
                style={{
                  transformStyle: "preserve-3d",
                  transform: revealed ? "rotateY(180deg)" : "rotateY(0deg)",
                  transition: reducedMotion
                    ? "none"
                    : "transform 0.54s cubic-bezier(0.22, 1, 0.36, 1)",
                }}
                className="relative h-full w-full"
              >
                {/* ---------------- CARD BACK (Face-Down Playing Card) ---------------- */}
                <div
                  style={{ backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}
                  className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-md border border-[#f0a94b]/35 bg-[#2a1720] p-1.5 shadow-[0_8px_18px_-6px_rgba(0,0,0,0.65)] transition-transform duration-200 group-hover:-translate-y-1 group-hover:border-[#f0a94b]/75"
                >
                  {/* Classic diamond-lattice card back pattern */}
                  <div
                    className="relative flex h-full w-full items-center justify-center rounded-[3px] border border-[#f0a94b]/45 bg-[#3b1c29]"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(45deg, rgba(240,169,75,0.12) 0px, rgba(240,169,75,0.12) 2px, transparent 2px, transparent 9px), repeating-linear-gradient(-45deg, rgba(240,169,75,0.12) 0px, rgba(240,169,75,0.12) 2px, transparent 2px, transparent 9px)",
                    }}
                  >
                    {/* Tiny corner pips */}
                    <span aria-hidden className="absolute left-1.5 top-1 text-[8px] text-[#f0a94b]/70">
                      ◆
                    </span>
                    <span aria-hidden className="absolute bottom-1 right-1.5 text-[8px] text-[#f0a94b]/70">
                      ◆
                    </span>

                    {/* Center card crest */}
                    <span
                      aria-hidden
                      className="grid size-9 place-items-center rounded-full border border-[#f0a94b]/60 bg-[#24121a] font-display text-sm italic text-[#f0a94b] shadow-inner"
                    >
                      d.
                    </span>
                  </div>
                </div>

                {/* ---------------- CARD FRONT (Ivory Playing Card Face) ---------------- */}
                <div
                  style={{
                    backfaceVisibility: "hidden",
                    WebkitBackfaceVisibility: "hidden",
                    transform: "rotateY(180deg)",
                  }}
                  className={`absolute inset-0 flex flex-col justify-between overflow-hidden rounded-md border-2 bg-[#faf5ea] p-2 text-[#1b1816] shadow-[0_10px_22px_-8px_rgba(0,0,0,0.6)] transition-shadow duration-300 ${
                    card.matched
                      ? "border-[#00b06f] shadow-[0_0_20px_-2px_rgba(0,176,111,0.55)]"
                      : "border-[#d8cbb4]"
                  }`}
                >
                  {/* Top-left playing-card index */}
                  <div className="flex items-center justify-between leading-none">
                    <span
                      className="flex flex-col items-center font-mono text-[9px] font-bold"
                      style={{ color: card.color }}
                    >
                      <span>{card.tag}</span>
                      <span className="text-[11px] leading-tight">{card.suit}</span>
                    </span>
                    {card.matched && (
                      <span className="rounded-full bg-[#00b06f]/15 px-1.5 py-0.5 font-mono text-[8px] font-bold text-[#008f5a]">
                        ✓
                      </span>
                    )}
                  </div>

                  {/* Center Tech Emblem & Label */}
                  <div className="flex flex-col items-center justify-center text-center">
                    <span
                      className="grid size-9 place-items-center rounded-lg font-mono text-xs font-extrabold text-white shadow-xs"
                      style={{ backgroundColor: card.color }}
                    >
                      {card.tag}
                    </span>
                    <span className="mt-1.5 font-display text-xs font-semibold leading-tight text-[#1b1816] sm:text-[13px]">
                      {card.label}
                    </span>
                  </div>

                  {/* Bottom-right inverted playing-card index */}
                  <div className="flex justify-end leading-none">
                    <span
                      className="flex rotate-180 flex-col items-center font-mono text-[9px] font-bold"
                      style={{ color: card.color }}
                    >
                      <span>{card.tag}</span>
                      <span className="text-[11px] leading-tight">{card.suit}</span>
                    </span>
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Win celebration banner inside the game board */}
      {won && (
        <div className="mt-4 flex flex-col items-center justify-between gap-3 rounded-xl border border-[#00b06f]/50 bg-[#00b06f]/15 px-4 py-3 text-center sm:flex-row sm:text-left">
          <div className="flex items-center gap-2.5">
            <Sparkles className="size-5 shrink-0 text-[#00d687]" aria-hidden />
            <div>
              <p className="text-sm font-bold text-white">Tech Totem Mastered! ★</p>
              <p className="text-xs text-white/75">
                Matched all 6 pairs in {moves} moves ({seconds}s).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetGame}
            className="shrink-0 cursor-pointer rounded-lg bg-[#00b06f] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#00c27a]"
          >
            Play Again
          </button>
        </div>
      )}
    </div>
  );
}
