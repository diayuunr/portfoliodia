"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, Box, DoorOpen, LayoutGrid, MoveHorizontal } from "lucide-react";
import { useCallback, useState } from "react";
import { GalleryCanvas } from "@/components/three";
import type { Project } from "@/data/portfolio";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import Exhibit from "./Exhibit";
import ProjectDrawer from "./ProjectDrawer";
import { FILTERS, filterProjects, projectSummary, projectYear, type Filter } from "./gallery";

type ViewMode = "3d" | "wall";

/**
 * Interactive 3D project gallery (Shutabug-inspired curved WebGL exhibition)
 * with a floating editorial HUD, category filtering, keyboard/drag/wheel navigation,
 * accessible slide-over case-study drawer, and a one-click classic wall fallback.
 */
export default function ProjectGallery() {
  const reducedMotion = usePrefersReducedMotion();

  const [filter, setFilter] = useState<Filter>("All");
  const [mode, setMode] = useState<ViewMode>("3d");
  const [entered, setEntered] = useState(false);
  const [loopFlash, setLoopFlash] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [jumpToken, setJumpToken] = useState(0);
  const [open, setOpen] = useState<Project | null>(null);

  const items = filterProjects(filter);
  const safeIndex = Math.min(activeIndex, Math.max(0, items.length - 1));
  const activeProject = items[safeIndex] ?? items[0];

  const jumpTo = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(items.length - 1, index));
      setActiveIndex(clamped);
      setJumpToken((n) => n + 1);
    },
    [items.length],
  );

  const step = useCallback(
    (dir: 1 | -1) => {
      jumpTo(safeIndex + dir);
    },
    [jumpTo, safeIndex],
  );

  const chooseFilter = (next: Filter) => {
    if (next === filter) return;
    setFilter(next);
    setActiveIndex(0);
    setJumpToken((n) => n + 1);
  };

  const closeDrawer = useCallback(() => setOpen(null), []);
  const handleEnter = useCallback(() => setEntered(true), []);
  const handleExitLoop = useCallback(() => {
    setLoopFlash(true);
    setEntered(false);
    setActiveIndex(0);
    window.setTimeout(() => setLoopFlash(false), 450);
  }, []);
  const handleWebglFallback = useCallback(() => setMode("wall"), []);

  const numberLabel = String(safeIndex + 1).padStart(2, "0");
  const totalLabel = String(items.length).padStart(2, "0");

  return (
    <>
      {mode === "3d" ? (
        <section
          aria-labelledby="gallery-title"
          className="relative isolate flex h-[100dvh] flex-col overflow-hidden pt-nav"
        >
          {/* Warm ambient lantern wash */}
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
            <div className="lantern-halo absolute left-1/2 top-[10%] h-[72vmin] w-[72vmin] -translate-x-1/2 rounded-full opacity-55 animate-flicker" />
            <div className="grain absolute inset-0" />
          </div>

          {/* Full-bleed interactive 3D WebGL stage */}
          <div
            role="region"
            aria-label="Interactive 3D exhibition gallery. Drag, scroll, or use arrow keys to explore projects."
            className="absolute inset-0 z-0"
          >
            <GalleryCanvas
              className="h-full w-full"
              projects={items}
              activeIndex={safeIndex}
              jumpToken={jumpToken}
              entered={entered}
              paused={Boolean(open)}
              onEnter={handleEnter}
              onExitLoop={handleExitLoop}
              onActiveChange={setActiveIndex}
              onSelectProject={setOpen}
              onWebglError={handleWebglFallback}
            />
          </div>

          {/* Brief warm sunlit transition veil when looping from exit portal back to grand entrance */}
          <div
            aria-hidden
            className={`pointer-events-none absolute inset-0 z-20 bg-[#fff5e2] transition-opacity duration-500 ${
              loopFlash ? "opacity-85" : "opacity-0"
            }`}
          />

          {/* ---------------- Unified dark rounded top bar ---------------- */}
          <header className="container-editorial pointer-events-none relative z-10 pt-4 sm:pt-5">
            <div className="pointer-events-auto flex flex-col gap-3 rounded-2xl border border-white/12 bg-[#161210]/90 px-4 py-3 shadow-lifted backdrop-blur-md sm:px-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="shrink-0">
                <p className="eyebrow">Selected works · {items.length} on view</p>
                <h1 id="gallery-title" className="mt-0.5 font-display text-2xl text-foreground sm:text-[1.75rem]">
                  The <span className="text-lantern-gradient italic">gallery</span>
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Filter by category"
                  className="flex flex-wrap gap-1.5"
                >
                  {FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={filter === f.id}
                      onClick={() => chooseFilter(f.id)}
                      className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm ${
                        filter === f.id
                          ? "border-lantern bg-lantern text-primary-foreground shadow-soft"
                          : "border-white/15 bg-white/5 text-foreground/85 hover:border-lantern/60 hover:bg-white/10 hover:text-foreground"
                      }`}
                    >
                      {f.id}
                      <span className="ml-1.5 font-mono text-[11px] opacity-70">{f.count}</span>
                    </button>
                  ))}
                </div>

                {/* 3D / Classic Wall view toggle */}
                <div
                  role="group"
                  aria-label="Gallery view mode"
                  className="ml-auto inline-flex rounded-full border border-white/15 bg-black/35 p-0.5 lg:ml-2"
                >
                  <button
                    type="button"
                    aria-pressed={true}
                    onClick={() => setMode("3d")}
                    className="inline-flex items-center gap-1.5 rounded-full bg-lantern px-3 py-1 text-xs font-medium text-primary-foreground"
                  >
                    <Box className="size-3.5" aria-hidden />
                    3D
                  </button>
                  <button
                    type="button"
                    aria-pressed={false}
                    onClick={() => setMode("wall")}
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <LayoutGrid className="size-3.5" aria-hidden />
                    Wall
                  </button>
                </div>
              </div>
            </div>
          </header>

          {/* Spacer lets pointer events pass freely to the 3D stage */}
          <div className="pointer-events-none flex-1" />

          {/* ---------------- Bottom entrance prompt OR active curatorial plaque ---------------- */}
          {!entered ? (
            <footer className="container-editorial pointer-events-none relative z-10 pb-6 sm:pb-8">
              <div className="pointer-events-auto mx-auto flex max-w-xl flex-col items-center gap-3 rounded-2xl border border-white/12 bg-[#161210]/90 px-6 py-5 text-center shadow-lifted backdrop-blur-md">
                <p className="eyebrow">Grand Entrance · {items.length} Works Inside</p>
                <h2 className="font-display text-2xl text-foreground sm:text-3xl">
                  Welcome to the Exhibition Hall
                </h2>
                <p className="text-sm text-muted-foreground">
                  Open the double doors to step onto the red carpet and walk through the sunlit gallery.
                </p>
                <button
                  type="button"
                  onClick={handleEnter}
                  className="mt-1 inline-flex items-center gap-2.5 rounded-full bg-lantern px-7 py-3 text-sm font-semibold text-primary-foreground shadow-lantern transition-transform duration-200 hover:-translate-y-0.5 hover:bg-lantern-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <DoorOpen className="size-4" aria-hidden />
                  Open Doors &amp; Enter
                </button>
                <p className="font-mono text-[11px] text-muted-foreground/85">
                  Or click the double doors directly · Scroll forward · Press W
                </p>
              </div>
            </footer>
          ) : (
            activeProject && (
              <footer className="container-editorial pointer-events-none relative z-10 pb-5 sm:pb-7">
                <div className="pointer-events-auto flex flex-col gap-4 rounded-2xl border border-white/12 bg-[#161210]/90 px-5 py-4 shadow-lifted backdrop-blur-md sm:px-6 lg:flex-row lg:items-center lg:justify-between">
                  {/* Active exhibit plaque */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs text-lantern">
                        No.{numberLabel} <span className="text-muted-foreground">/ {totalLabel}</span>
                      </span>
                      <span aria-hidden className="h-1 w-1 rounded-full bg-border" />
                      <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                        {safeIndex % 2 === 0 ? "Left wall" : "Right wall"} · {activeProject.category} · {projectYear(activeProject)}
                      </span>
                      {activeProject.status && (
                        <span className="rounded-full bg-lantern/15 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-lantern">
                          {activeProject.status}
                        </span>
                      )}
                    </div>

                    <h2 className="mt-1 truncate font-display text-xl text-foreground sm:text-2xl">
                      {activeProject.title}
                    </h2>

                    <p className="mt-1 hidden max-w-2xl truncate text-sm text-muted-foreground sm:block">
                      {projectSummary(activeProject)}
                    </p>
                  </div>

                  {/* Actions + scrubber + arrows */}
                  <div className="flex flex-wrap items-center justify-between gap-3 lg:shrink-0">
                    <button
                      type="button"
                      onClick={() => setOpen(activeProject)}
                      className="inline-flex items-center gap-2 rounded-full bg-lantern px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-lantern transition-transform duration-200 hover:-translate-y-0.5 hover:bg-lantern-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      Inspect notes
                      <ArrowUpRight className="size-4" aria-hidden />
                    </button>

                    {/* Exhibit jump dots */}
                    <div className="hidden items-center gap-1.5 sm:flex" role="tablist" aria-label="Jump to exhibit">
                      {items.map((p, idx) => (
                        <button
                          key={p.slug}
                          type="button"
                          role="tab"
                          aria-selected={idx === safeIndex}
                          aria-label={`Jump to ${p.title}`}
                          onClick={() => jumpTo(idx)}
                          className={`h-2 rounded-full transition-all duration-300 focus-visible:outline-2 focus-visible:outline-ring ${
                            idx === safeIndex
                              ? "w-7 bg-lantern"
                              : "w-2 bg-foreground/25 hover:bg-foreground/50"
                          }`}
                        />
                      ))}
                    </div>

                    {/* Prev / Next arrows */}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => step(-1)}
                        disabled={safeIndex <= 0}
                        aria-label="Previous piece"
                        className="grid size-10 place-items-center rounded-full border border-border bg-surface/70 text-foreground transition-colors hover:border-lantern hover:text-lantern disabled:opacity-35 disabled:hover:border-border disabled:hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <ArrowLeft className="size-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => step(1)}
                        disabled={safeIndex >= items.length - 1}
                        aria-label="Next piece"
                        className="grid size-10 place-items-center rounded-full border border-border bg-surface/70 text-foreground transition-colors hover:border-lantern hover:text-lantern disabled:opacity-35 disabled:hover:border-border disabled:hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <ArrowRight className="size-4" aria-hidden />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 flex justify-center">
                  <p className="inline-flex items-center justify-center gap-2 rounded-full border border-white/12 bg-[#161210]/85 px-4 py-1 text-center font-mono text-[11px] text-foreground/85 backdrop-blur-md">
                    <MoveHorizontal className="size-3.5 text-lantern" aria-hidden />
                    Scroll or W / S to walk straight · Drag or A / D to look left &amp; right · Walk through end arch to loop
                  </p>
                </div>
              </footer>
            )
          )}
        </section>
      ) : (
        /* ---------------- Classic accessible 2D wall fallback ---------------- */
        <section aria-labelledby="gallery-title" className="relative pt-nav">
          <div aria-hidden className="lantern-halo pointer-events-none absolute -top-40 left-1/4 h-96 w-1/2 opacity-50" />

          <header className="container-editorial relative pb-10 pt-10 lg:flex lg:items-end lg:justify-between lg:gap-10">
            <div>
              <p className="eyebrow">Selected works · {items.length} on view</p>
              <h1 id="gallery-title" className="mt-3 font-display text-display-md text-foreground lg:text-display-sm">
                The <span className="text-lantern-gradient italic">gallery</span>
              </h1>
              <p className="mt-3 max-w-prose text-muted-foreground">
                Things I&apos;ve built, hung like prints on a studio wall. Click any piece to read its notes.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-2 lg:mt-0 lg:shrink-0">
              <div role="group" aria-label="Filter by category" className="flex gap-2 overflow-x-auto pb-1">
                {FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={filter === f.id}
                    onClick={() => chooseFilter(f.id)}
                    className={`shrink-0 rounded-full border px-4 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                      filter === f.id
                        ? "border-lantern bg-lantern text-primary-foreground"
                        : "border-border text-foreground/80 hover:border-lantern/60 hover:text-foreground"
                    }`}
                  >
                    {f.id}
                    <span className="ml-1.5 font-mono text-[11px] opacity-70">{f.count}</span>
                  </button>
                ))}
              </div>

              <div
                role="group"
                aria-label="Gallery view mode"
                className="inline-flex rounded-full border border-border bg-surface/70 p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={false}
                  onClick={() => setMode("3d")}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Box className="size-3.5" aria-hidden />
                  3D
                </button>
                <button
                  type="button"
                  aria-pressed={true}
                  onClick={() => setMode("wall")}
                  className="inline-flex items-center gap-1.5 rounded-full bg-lantern px-3 py-1 text-xs font-medium text-primary-foreground"
                >
                  <LayoutGrid className="size-3.5" aria-hidden />
                  Wall
                </button>
              </div>
            </div>
          </header>

          <div className="container-editorial grid gap-16 pb-24 md:grid-cols-2 lg:gap-20">
            {items.map((p, i) => (
              <Exhibit key={p.slug} project={p} index={i} tilt={!reducedMotion} onOpen={setOpen} />
            ))}

            <aside className="flex flex-col justify-center border-t border-border pt-10 md:col-span-2 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="eyebrow">End of exhibition</p>
                <p className="mt-2 font-display text-2xl text-foreground">Thanks for walking through.</p>
              </div>
              <div className="mt-6 flex flex-wrap gap-3 text-sm lg:mt-0">
                <Link href="/#about" className="rounded-full border border-border px-4 py-2 hover:border-lantern hover:text-lantern">
                  Visit the studio
                </Link>
                <Link href="/#contact" className="rounded-full bg-primary px-4 py-2 text-primary-foreground">
                  Say hello
                </Link>
              </div>
            </aside>
          </div>
        </section>
      )}

      <ProjectDrawer project={open} onClose={closeDrawer} reducedMotion={reducedMotion} />
    </>
  );
}
