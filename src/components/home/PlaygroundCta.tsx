"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { PlaygroundCanvas, type PlayInput, type PlayerState } from "@/components/three";
import { LANDMARKS, type LandmarkId } from "@/components/playground/landmarks";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";

const EMPTY_DISCOVERED: ReadonlySet<LandmarkId> = new Set();

/**
 * Home-page Playground CTA section styled consistently with `AboutSection` and `GalleryCta`:
 * the live 3D Roblox-style floating island fills the full viewport as an orbiting background
 * diorama (lazy-loaded via IntersectionObserver), blended softly into the studio background
 * with floating editorial copy and the signature Roblox green Play button.
 */
export default function PlaygroundCta() {
  const reducedMotion = usePrefersReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);

  const previewInput = useRef<PlayInput>({
    keys: new Set(),
    joy: { x: 0, y: 0 },
    jump: false,
    camYaw: 0,
    camPitch: 0.46,
    camDist: 10.5,
  });
  const previewPlayer = useRef<PlayerState>({ x: 0, z: 0, yaw: Math.PI });
  const noopNear = useCallback(() => {}, []);

  // Lazy-mount the 3D island diorama once the section is about a screen away (matching About & GalleryCta).
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), {
      rootMargin: "100% 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="playground"
      aria-labelledby="playground-cta-title"
      className="relative isolate h-dvh min-h-[640px] scroll-mt-0 overflow-hidden"
    >
      {/* ---------- Full-screen Live 3D Roblox Island Diorama Background ---------- */}
      <div className="absolute inset-0">
        {near && (
          <PlaygroundCanvas
            className="size-full"
            preview
            input={previewInput}
            player={previewPlayer}
            started={false}
            discovered={EMPTY_DISCOVERED}
            onNear={noopNear}
            reducedMotion={reducedMotion}
          />
        )}
      </div>

      {/* Soft studio fades blending the sunlit 3D island seamlessly into neighbouring sections */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-linear-to-b from-background via-background/40 to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-background via-background/85 to-transparent lg:h-1/3 lg:via-background/35" />
      <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 hidden w-24 bg-linear-to-r from-background/75 to-transparent lg:block" />
      <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 hidden w-3/5 bg-linear-to-l from-background via-background/88 to-transparent lg:block" />

      {/* ---------- Floating Editorial Copy & Signature Roblox Play CTA ---------- */}
      <div className="pointer-events-none absolute inset-0 z-10">
        <div className="container-editorial flex h-full flex-col justify-end pb-10 pt-[calc(4.5rem+1.25rem)] sm:pb-12 md:pt-12 lg:justify-center lg:py-10">
          <div className="pointer-events-auto flex flex-col items-center text-center lg:ml-auto lg:w-[min(44vw,520px)] lg:items-start lg:text-left">
            <p className="eyebrow">Playground</p>

            <h2
              id="playground-cta-title"
              className="mt-2 font-display text-[1.65rem] leading-[1.1] text-foreground sm:mt-3 sm:text-[2.1rem] lg:mt-4 lg:text-display-sm"
            >
              Diayu&apos;s Mini <span className="text-lantern-gradient italic">Roblox-Style</span> World.
            </h2>

            <p className="mt-2.5 max-w-prose text-[11px] leading-relaxed text-muted-foreground sm:mt-3.5 sm:text-sm lg:mt-5 lg:text-base">
              Since I love playing Roblox, I turned my portfolio into a blocky 3D island you can
              walk and jump around. Spawn at the plaza and play mini-games at all{" "}
              {LANDMARKS.length} totems.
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
      </div>
    </section>
  );
}
