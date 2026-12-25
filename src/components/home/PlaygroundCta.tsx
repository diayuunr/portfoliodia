"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { PlaygroundCanvas, type PlayInput, type PlayerState } from "@/components/three";
import { LANDMARKS, type LandmarkId } from "@/components/playground/landmarks";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";

const EMPTY_DISCOVERED: ReadonlySet<LandmarkId> = new Set();

/**
 * Home-page Playground CTA section featuring a transparent-background, seamlessly floating
 * 3D Roblox island diorama positioned purely on the left column (so section transitions
 * stay completely seamless with zero hard box/sky edges).
 */
export default function PlaygroundCta() {
  const reducedMotion = usePrefersReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const [mounted, setMounted] = useState(false);
  const [inView, setInView] = useState(false);

  const previewInput = useRef<PlayInput>({
    keys: new Set(),
    joy: { x: 0, y: 0 },
    jump: false,
    camYaw: 0,
    camPitch: 0.46,
    camDist: 10.5,
  });
  const previewPlayer = useRef<PlayerState>({ x: 9.6, z: 9.6, yaw: -Math.PI / 2 });
  const noopNear = useCallback(() => {}, []);

  // Lazy-mount only when approaching the section, and pause GPU rendering whenever scrolled out of view.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) setMounted(true);
      },
      { rootMargin: "220px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="playground"
      aria-labelledby="playground-cta-title"
      className="relative isolate flex min-h-dvh flex-col justify-center overflow-hidden py-14 lg:min-h-0 lg:py-20"
    >
      <div className="container-editorial grid grid-cols-1 items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
        {/* ---------------- Seamless Transparent 3D Floating Island (Left Only) ---------------- */}
        <div className="relative mx-auto aspect-square w-full max-w-[340px] sm:max-w-[420px] lg:max-w-[480px]">
          {mounted && (
            <PlaygroundCanvas
              className="size-full"
              preview
              active={inView}
              input={previewInput}
              player={previewPlayer}
              started={false}
              discovered={EMPTY_DISCOVERED}
              onNear={noopNear}
              reducedMotion={reducedMotion}
            />
          )}
        </div>

        {/* ---------------- Editorial Copy & Signature Roblox Play CTA (Right) ---------------- */}
        <div className="mx-auto flex max-w-lg flex-col items-center text-center lg:mx-0 lg:max-w-none lg:items-start lg:text-left">
          <p className="eyebrow">Playground</p>

          <h2
            id="playground-cta-title"
            className="mt-2 font-display text-[1.65rem] leading-[1.1] text-foreground sm:mt-3 sm:text-[2.1rem] lg:mt-4 lg:text-display-sm"
          >
            Stroll Around <span className="text-lantern-gradient italic">Yogyakarta</span> Monopoly City.
          </h2>

          <p className="mt-2.5 max-w-prose text-xs leading-relaxed text-muted-foreground sm:mt-3.5 sm:text-sm lg:mt-5 lg:text-base">
            I turned my portfolio into a 3D Monopoly-style miniature Yogyakarta centered around{" "}
            <strong className="font-semibold text-foreground">Tugu Jogja</strong>. Stroll freely or
            roll the dice around the city to play mini-games at all {LANDMARKS.length} landmarks.
          </p>

          <dl className="mt-4 flex flex-wrap items-start justify-center gap-x-6 gap-y-2.5 sm:mt-6 sm:gap-x-10 lg:mt-7 lg:justify-start">
            <div>
              <dt className="eyebrow text-[10px] text-muted-foreground">Totems</dt>
              <dd className="mt-0.5 font-display text-2xl text-foreground sm:text-3xl">
                {String(LANDMARKS.length).padStart(2, "0")}
              </dd>
            </div>
            <div>
              <dt className="eyebrow text-[10px] text-muted-foreground">Mode</dt>
              <dd className="mt-0.5 font-display text-2xl text-foreground sm:text-3xl">
                Mini-Games
              </dd>
            </div>
            <div>
              <dt className="eyebrow text-[10px] text-muted-foreground">Controls</dt>
              <dd className="mt-0.5 font-display text-2xl text-foreground sm:text-3xl">
                WASD / Jump
              </dd>
            </div>
          </dl>

          <div className="mt-5 flex flex-col items-center gap-2.5 sm:mt-7 sm:flex-row sm:gap-4 lg:mt-9 lg:items-center">
            <Link
              href="/playground"
              className="group inline-flex h-12 min-w-[210px] items-center justify-center gap-2.5 rounded-xl bg-[#00b06f] px-7 text-sm font-bold text-white shadow-[0_6px_0_#007d4f,0_12px_24px_-8px_rgba(0,176,111,0.5)] transition-all duration-150 hover:bg-[#00c27a] active:translate-y-1 active:shadow-[0_2px_0_#007d4f] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#00b06f] sm:text-base"
            >
              <Play aria-hidden className="size-5 fill-current" />
              Play Experience
            </Link>
            <span className="font-mono text-[11px] text-muted-foreground sm:text-xs">
              Free roam · 3rd &amp; 1st POV
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
