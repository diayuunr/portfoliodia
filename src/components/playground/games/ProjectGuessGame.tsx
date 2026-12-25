"use client";

import Image from "next/image";
import { useCallback, useState } from "react";
import { ArrowRight, Check, Flame, RotateCcw, Sparkles, X } from "lucide-react";
import { projects, type Project } from "@/data/portfolio";
import type { TotemGameProps } from "./types";

interface QuizRound {
  answer: Project;
  options: Project[];
  clue: string;
  fact: string;
  zoomOrigin: string;
}

const TOTAL_ROUNDS = 5;
const PASS_SCORE = 3;
const ZOOM_ORIGINS = ["origin-top-left", "origin-top-right", "origin-center", "origin-bottom-left", "origin-top"] as const;

/** Shuffles a shallow copy of an array using Fisher-Yates. */
function shuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Builds 5 randomized visual rounds from Diayu's real portfolio projects. */
function buildRounds(): QuizRound[] {
  const pool = shuffle(projects);
  const picked = pool.slice(0, Math.min(TOTAL_ROUNDS, pool.length));

  return picked.map((answer, idx) => {
    const distractors = shuffle(projects.filter((p) => p.slug !== answer.slug)).slice(0, 3);
    const options = shuffle([answer, ...distractors]);
    const clue = answer.features?.[0] ?? `${answer.category} · ${answer.role}`;
    const metric = answer.metrics?.[0];
    const fact = metric ? `${metric.value} — ${metric.label}` : `${answer.role} · ${answer.duration}`;
    return {
      answer,
      options,
      clue,
      fact,
      zoomOrigin: ZOOM_ORIGINS[idx % ZOOM_ORIGINS.length],
    };
  });
}

/**
 * Totem Mini-Game #2 (Gallery Easel): Guess the Build.
 * A 5-round visual quiz showing a zoomed-in mystery crop of one of Diayu's real projects
 * plus a feature clue. Answering zooms out to reveal the full artwork and a highlight fact.
 */
export default function ProjectGuessGame({ onWin, reducedMotion }: TotemGameProps) {
  const [rounds, setRounds] = useState<QuizRound[]>(() => buildRounds());
  const [roundIdx, setRoundIdx] = useState<number>(0);
  const [pickedSlug, setPickedSlug] = useState<string | null>(null);
  const [score, setScore] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [finished, setFinished] = useState<boolean>(false);

  const current = rounds[roundIdx];
  const answered = pickedSlug !== null;
  const isCorrect = answered && pickedSlug === current?.answer.slug;

  const restart = useCallback(() => {
    setRounds(buildRounds());
    setRoundIdx(0);
    setPickedSlug(null);
    setScore(0);
    setStreak(0);
    setFinished(false);
  }, []);

  const handlePick = (slug: string) => {
    if (answered || !current) return;
    setPickedSlug(slug);
    if (slug === current.answer.slug) {
      setScore((s) => s + 1);
      setStreak((st) => st + 1);
    } else {
      setStreak(0);
    }
  };

  const handleNext = () => {
    if (roundIdx + 1 >= rounds.length) {
      setFinished(true);
      if (score >= PASS_SCORE) {
        onWin(`Scored ${score}/${rounds.length}`);
      }
      return;
    }
    setRoundIdx((i) => i + 1);
    setPickedSlug(null);
  };

  if (!current) return null;

  if (finished) {
    const passed = score >= PASS_SCORE;
    return (
      <div className="space-y-4">
        <div
          className={`rounded-xl border p-5 text-center ${
            passed
              ? "border-[#00b06f]/55 bg-[#00b06f]/15"
              : "border-white/15 bg-white/6"
          }`}
        >
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#00d687]">
            {passed ? "Gallery Easel Mastered! ★" : "Nice Try!"}
          </p>
          <p className="mt-2 font-display text-4xl font-semibold text-white">
            {score} <span className="text-white/45">/ {rounds.length}</span>
          </p>
          <p className="mt-2 text-xs leading-relaxed text-white/75 sm:text-sm">
            {passed
              ? "You know Diayu's builds well! Your Mastery Star is now unlocked on the leaderboard."
              : `Score at least ${PASS_SCORE}/${rounds.length} to unlock the Gallery Easel Mastery Star.`}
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
      </div>
    );
  }

  return (
    <div>
      {/* Compact Roblox-style stats strip */}
      <div className="mb-3.5 flex items-center justify-between gap-2 rounded-xl bg-white/6 px-3.5 py-2 font-mono text-xs">
        <div className="flex items-center gap-4">
          <span>
            <span className="text-white/55">Round </span>
            <strong className="text-white">
              {roundIdx + 1}/{rounds.length}
            </strong>
          </span>
          <span>
            <span className="text-white/55">Score </span>
            <strong className="text-[#00d687]">{score}</strong>
          </span>
          {streak >= 2 && (
            <span className="inline-flex items-center gap-1 text-[#f2a65a]">
              <Flame className="size-3.5" aria-hidden />
              {streak}x
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={restart}
          aria-label="Restart Guess the Build"
          className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[11px] font-medium text-white/80 transition-colors hover:bg-white/12 hover:text-white"
        >
          <RotateCcw className="size-3" aria-hidden />
          Reset
        </button>
      </div>

      {/* Mystery Framed Artwork (zoomed-in before answering, zooms out crisp on reveal) */}
      <div className="relative overflow-hidden rounded-lg border-2 border-[#f2a65a]/40 bg-[#101214]">
        <div className="relative aspect-[16/9] w-full overflow-hidden">
          <Image
            src={current.answer.image.src}
            alt={answered ? current.answer.image.alt : "Mystery project screenshot"}
            fill
            sizes="(max-width: 640px) 100vw, 480px"
            className={`${
              current.answer.image.fit === "contain" ? "object-contain" : "object-cover object-top"
            } ${current.zoomOrigin} ${
              reducedMotion ? "" : "transition-transform duration-500 ease-out"
            } ${answered ? "scale-100" : "scale-[1.75]"}`}
          />

          {/* Subtle mystery label before reveal */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 via-black/45 to-transparent px-3.5 pb-2.5 pt-8">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#f2a65a]">
              {current.answer.category} · Clue
            </p>
            <p className="mt-0.5 line-clamp-1 text-xs font-medium text-white sm:text-sm">
              {current.clue}
            </p>
          </div>
        </div>
      </div>

      {/* 4 Project Title Choices */}
      <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {current.options.map((opt) => {
          const isAnswer = opt.slug === current.answer.slug;
          const isPicked = opt.slug === pickedSlug;

          let stateClasses =
            "border-white/15 bg-[#23262c] text-white/90 hover:border-[#f2a65a]/70 hover:bg-[#2b2f37]";
          if (answered) {
            if (isAnswer) {
              stateClasses = "border-[#00b06f] bg-[#00b06f]/20 text-white";
            } else if (isPicked) {
              stateClasses = "border-[#e05263] bg-[#e05263]/20 text-white/90";
            } else {
              stateClasses = "border-white/8 bg-[#1f2227] text-white/45";
            }
          }

          return (
            <button
              key={opt.slug}
              type="button"
              disabled={answered}
              onClick={() => handlePick(opt.slug)}
              className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors disabled:cursor-default sm:text-sm ${stateClasses}`}
            >
              <span className="truncate">{opt.title}</span>
              {answered && isAnswer && <Check className="size-4 shrink-0 text-[#00d687]" aria-hidden />}
              {answered && isPicked && !isAnswer && <X className="size-4 shrink-0 text-[#ff6b7a]" aria-hidden />}
            </button>
          );
        })}
      </div>

      {/* Instant Reveal Feedback + Next Round Button */}
      {answered && (
        <div className="mt-3.5 flex flex-col items-start justify-between gap-2.5 rounded-lg border border-white/12 bg-white/6 px-3.5 py-2.5 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <p className={`flex items-center gap-1.5 text-xs font-bold ${isCorrect ? "text-[#00d687]" : "text-[#ff8a95]"}`}>
              {isCorrect && <Sparkles className="size-3.5" aria-hidden />}
              {isCorrect ? "Spot on!" : `It was ${current.answer.title}`}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-white/70">{current.fact}</p>
          </div>
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#00b06f] px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#00c27a]"
          >
            {roundIdx + 1 >= rounds.length ? "See Result" : "Next Round"}
            <ArrowRight className="size-3.5" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
