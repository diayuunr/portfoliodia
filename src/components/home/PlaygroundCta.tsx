"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Compass, Gamepad2, MapPin, Sparkles } from "lucide-react";
import { LANDMARKS, type Landmark } from "@/components/playground/landmarks";

/**
 * Hand-tuned island coordinates (x%, y%) on the tilted 3D isometric terrain slab
 * so all 5 landmarks sit cleanly on the island plateaus with clear paths to the plaza.
 */
const ISLAND_COORDS: readonly { x: number; y: number }[] = [
  { x: 50, y: 18 }, // Gallery easel (north ridge)
  { x: 80, y: 40 }, // Tech totem (east terrace)
  { x: 69, y: 76 }, // Design corner (south-east cliff)
  { x: 29, y: 74 }, // Trophy stand (south-west overlook)
  { x: 20, y: 39 }, // Mailbox (west gate)
];

/**
 * Home-page CTA section inviting visitors into the full-screen 3D `/playground` island.
 * Features an interactive tilted 3D isometric island map preview with extruded terrain,
 * central stone plaza, winding footpaths, and upright glowing 3D map pins for all 5 landmarks.
 */
export default function PlaygroundCta() {
  const [selected, setSelected] = useState<Landmark>(LANDMARKS[0]);

  return (
    <section
      id="playground"
      aria-labelledby="playground-cta-title"
      className="relative isolate overflow-hidden py-10 sm:py-14 lg:py-16"
    >
      {/* Warm evening atmosphere glow behind the 3D island map */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="lantern-halo absolute left-[18%] top-[22%] h-[52vmin] w-[52vmin] rounded-full opacity-35" />
      </div>

      <div className="container-editorial grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1fr)] lg:gap-12">
        {/* ---------------- Interactive 3D Isometric Island Map ---------------- */}
        <div className="relative mx-auto w-full max-w-[480px]">
          <div className="relative overflow-hidden rounded-2xl border border-lantern/25 bg-surface/90 p-4 shadow-lifted backdrop-blur-md sm:p-5">
            {/* Map header */}
            <div className="flex items-center justify-between gap-2 border-b border-border/80 pb-2.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 text-lantern">
                <Compass aria-hidden className="size-3.5" />
                3D Island Map
              </span>
              <span>Tap any pin to inspect</span>
            </div>

            {/* 3D Perspective Stage */}
            <div
              className="relative mx-auto my-2 flex h-[270px] w-full items-center justify-center sm:h-[300px]"
              style={{ perspective: "920px" }}
            >
              {/* Subtle ambient ocean/sky shadow beneath floating island */}
              <div
                aria-hidden
                className="pointer-events-none absolute bottom-5 h-16 w-[74%] rounded-full bg-black/55 blur-2xl"
              />

              {/* Tilted 3D Isometric Terrain Slab */}
              <div
                className="relative h-[235px] w-[255px] sm:h-[260px] sm:w-[285px]"
                style={{
                  transform: "rotateX(55deg) rotateZ(-28deg)",
                  transformStyle: "preserve-3d",
                }}
              >
                {/* Extruded rocky cliff underside (gives physical 3D thickness) */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 rounded-[28px] border border-[#3c2d21] bg-linear-to-b from-[#4a3728] to-[#261b13]"
                  style={{ transform: "translateZ(-16px)" }}
                />
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 rounded-[28px] bg-[#3b2c20]"
                  style={{ transform: "translateZ(-8px)" }}
                />

                {/* Top sunlit moss & warm earth island surface */}
                <div
                  className="absolute inset-0 overflow-hidden rounded-[28px] border border-lantern/35 bg-linear-to-br from-[#343c29] via-[#272c20] to-[#1e2119] shadow-[inset_0_1px_18px_rgba(240,169,75,0.18)]"
                  style={{ transform: "translateZ(0px)" }}
                >
                  {/* Subtle isometric grid texture */}
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 opacity-25"
                    style={{
                      backgroundImage:
                        "linear-gradient(to right, rgba(243,234,219,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(243,234,219,0.16) 1px, transparent 1px)",
                      backgroundSize: "26px 26px",
                    }}
                  />

                  {/* Topographic elevation contours & footpaths connecting plaza to landmarks */}
                  <svg
                    aria-hidden
                    viewBox="0 0 100 100"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                  >
                    {/* Soft elevation contour plateau */}
                    <ellipse
                      cx="50"
                      cy="50"
                      rx="40"
                      ry="38"
                      fill="rgba(240, 169, 75, 0.05)"
                      stroke="rgba(243, 234, 219, 0.14)"
                      strokeWidth="0.6"
                      strokeDasharray="2 2"
                    />
                    <ellipse
                      cx="50"
                      cy="50"
                      rx="24"
                      ry="22"
                      fill="rgba(240, 169, 75, 0.07)"
                      stroke="rgba(240, 169, 75, 0.2)"
                      strokeWidth="0.6"
                    />

                    {/* Stone footpaths from central plaza to each landmark */}
                    {ISLAND_COORDS.map((pt, idx) => {
                      const isSel = selected.id === LANDMARKS[idx]?.id;
                      return (
                        <line
                          key={LANDMARKS[idx]?.id ?? idx}
                          x1="50"
                          y1="50"
                          x2={pt.x}
                          y2={pt.y}
                          stroke={isSel ? LANDMARKS[idx].color : "rgba(243, 234, 219, 0.28)"}
                          strokeWidth={isSel ? "1.6" : "1"}
                          strokeDasharray={isSel ? undefined : "2.2 2"}
                        />
                      );
                    })}
                  </svg>

                  {/* Raised warm stone central plaza */}
                  <div
                    aria-hidden
                    className="pointer-events-none absolute left-1/2 top-1/2 flex size-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-lantern/45 bg-[#362c22] shadow-[0_4px_12px_rgba(0,0,0,0.45)]"
                  >
                    <span className="size-2.5 rounded-full bg-lantern shadow-[0_0_12px_var(--lantern)]" />
                  </div>
                </div>

                {/* Upright 3D Map Pins standing vertically on top of the terrain */}
                {LANDMARKS.map((landmark, idx) => {
                  const pt = ISLAND_COORDS[idx] ?? { x: 50, y: 50 };
                  const isSelected = selected.id === landmark.id;
                  return (
                    <div
                      key={landmark.id}
                      style={{
                        left: `${pt.x}%`,
                        top: `${pt.y}%`,
                        transform: "translate(-50%, -50%) translateZ(2px)",
                        transformStyle: "preserve-3d",
                      }}
                      className="absolute"
                    >
                      {/* Ground ring shadow under pin */}
                      <span
                        aria-hidden
                        className="pointer-events-none absolute left-1/2 top-1/2 block size-5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform duration-200"
                        style={{
                          backgroundColor: isSelected ? `${landmark.color}44` : "rgba(0,0,0,0.38)",
                          boxShadow: isSelected ? `0 0 14px ${landmark.color}` : "none",
                          transform: isSelected
                            ? "translate(-50%, -50%) scale(1.25)"
                            : "translate(-50%, -50%) scale(1)",
                        }}
                      />

                      {/* Counter-rotated upright 3D pin + label */}
                      <button
                        type="button"
                        onClick={() => setSelected(landmark)}
                        onMouseEnter={() => setSelected(landmark)}
                        aria-pressed={isSelected}
                        aria-label={`Inspect 3D map landmark: ${landmark.name}`}
                        style={{
                          transform: "rotateZ(28deg) rotateX(-55deg) translateY(-18px)",
                          transformOrigin: "bottom center",
                        }}
                        className="group relative flex cursor-pointer flex-col items-center focus-visible:outline-none"
                      >
                        {/* Floating map pill */}
                        <span
                          className={`flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-semibold shadow-lifted transition-all duration-200 sm:px-2.5 sm:text-[10px] ${
                            isSelected
                              ? "scale-105 border-lantern bg-[#1b1612] text-foreground"
                              : "border-white/20 bg-[#161210]/90 text-foreground/85 group-hover:border-lantern/60 group-hover:text-foreground"
                          }`}
                        >
                          <MapPin
                            aria-hidden
                            className="size-2.5 shrink-0"
                            style={{ color: landmark.color }}
                          />
                          {landmark.name}
                        </span>

                        {/* Vertical glowing pin stem anchored to terrain */}
                        <span
                          aria-hidden
                          className="block w-[2px] rounded-full transition-all duration-200"
                          style={{
                            height: isSelected ? "18px" : "12px",
                            background: `linear-gradient(to bottom, ${landmark.color}, transparent)`,
                          }}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Active landmark quick-info strip (fixed height so card never shifts when switching pins) */}
            <div className="flex h-[106px] flex-col justify-center overflow-hidden rounded-xl border border-border/80 bg-surface-sunken/85 px-4 py-3">
              <p
                className="truncate font-mono text-[10px] uppercase tracking-[0.16em]"
                style={{ color: selected.color }}
              >
                {selected.eyebrow}
              </p>
              <p className="mt-0.5 truncate font-display text-base text-foreground">
                {selected.title}
              </p>
              <p className="mt-1 line-clamp-2 text-xs leading-tight text-muted-foreground">
                {selected.blurb}
              </p>
            </div>
          </div>
        </div>

        {/* ---------------- Editorial Copy & Launch CTA ---------------- */}
        <div className="flex flex-col items-start">
          <p className="eyebrow flex items-center gap-2">
            <Sparkles aria-hidden className="size-3.5" />
            Interactive Mode · 3D Playground
          </p>

          <h2 id="playground-cta-title" className="mt-3 text-display-sm text-foreground">
            Roam a tiny 3D island,{" "}
            <span className="text-lantern-gradient italic">built like a game.</span>
          </h2>

          <p className="mt-4 max-w-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
            Want a more playful way to explore my portfolio? Step onto an interactive 3D studio
            island, walk freely around the central plaza, and discover five glowing landmarks from
            featured builds and tech stack to design awards and a working mailbox.
          </p>

          <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3 sm:mt-7">
            <div>
              <dt className="eyebrow text-[10px] text-muted-foreground">Landmarks</dt>
              <dd className="mt-0.5 font-display text-2xl text-foreground sm:text-3xl">
                {String(LANDMARKS.length).padStart(2, "0")}
              </dd>
            </div>
            <div>
              <dt className="eyebrow text-[10px] text-muted-foreground">Controls</dt>
              <dd className="mt-0.5 font-display text-2xl text-foreground sm:text-3xl">
                WASD / Touch
              </dd>
            </div>
            <div>
              <dt className="eyebrow text-[10px] text-muted-foreground">Mode</dt>
              <dd className="mt-0.5 font-display text-2xl text-foreground sm:text-3xl">
                Free Roam
              </dd>
            </div>
          </dl>

          <div className="mt-7 flex flex-wrap items-center gap-4 sm:mt-8">
            <Link
              href="/playground"
              className="group inline-flex h-12 items-center justify-center gap-2.5 rounded-full bg-lantern px-7 text-sm font-semibold text-primary-foreground shadow-lantern transition-[transform,background-color] duration-200 ease-out-soft hover:-translate-y-0.5 hover:bg-lantern-deep active:translate-y-0 sm:text-base"
            >
              <Gamepad2
                aria-hidden
                size={18}
                className="transition-transform duration-200 group-hover:rotate-[-8deg]"
              />
              Enter 3D Playground
              <ArrowRight
                aria-hidden
                size={17}
                className="transition-transform duration-200 group-hover:translate-x-1"
              />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
