"use client";

import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Box,
  Check,
  ChevronDown,
  DoorOpen,
  LayoutGrid,
  MousePointerClick,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { GalleryCanvas, type GalleryGesture } from "@/components/three";
import type { Project } from "@/data/portfolio";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import Exhibit from "./Exhibit";
import MobileJoystick, { type JoystickVector } from "./MobileJoystick";
import ProjectDrawer from "./ProjectDrawer";
import { FILTERS, filterProjects, projectSummary, projectYear, type Filter } from "./gallery";

type ViewMode = "3d" | "wall";

const GESTURE_ITEMS: readonly {
  id: GalleryGesture;
  label: string;
  hintDesktop: string;
  hintMobile: string;
}[] = [
  { id: "forward", label: "Walk forward", hintDesktop: "Scroll / W", hintMobile: "Joystick ↑" },
  { id: "backward", label: "Walk back", hintDesktop: "Scroll / S", hintMobile: "Joystick ↓" },
  { id: "lookLeft", label: "Look left", hintDesktop: "Drag / A", hintMobile: "Joystick ←" },
  { id: "lookRight", label: "Look right", hintDesktop: "Drag / D", hintMobile: "Joystick →" },
];

/**
 * Compact dark rounded category dropdown replacing multi-pill strips so the
 * gallery header stays uncluttered and single-row on both mobile and desktop.
 */
function CategoryDropdown({
  value,
  onChange,
}: {
  value: Filter;
  onChange: (next: Filter) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const activeOption = FILTERS.find((f) => f.id === value) ?? FILTERS[0];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Filter projects by category: ${activeOption.id}`}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-lantern/60 hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-2 sm:px-3.5 sm:text-sm"
      >
        <span className="max-w-[110px] truncate sm:max-w-none">{activeOption.id}</span>
        <span className="font-mono text-[11px] text-lantern">{activeOption.count}</span>
        <ChevronDown
          className={`size-3.5 text-muted-foreground transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label="Project categories"
          className="absolute right-0 top-full z-30 mt-2 min-w-[205px] rounded-xl border border-white/15 bg-[#161210]/96 p-1.5 shadow-lifted backdrop-blur-md"
        >
          {FILTERS.map((f) => {
            const selected = f.id === value;
            return (
              <li key={f.id} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(f.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors sm:text-sm ${
                    selected
                      ? "bg-lantern text-primary-foreground"
                      : "text-foreground/85 hover:bg-white/10 hover:text-foreground"
                  }`}
                >
                  <span className="truncate">{f.id}</span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] opacity-80">
                    {f.count}
                    {selected && <Check className="size-3.5" aria-hidden />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/**
 * Interactive 3D sunlit red-carpet gallery corridor with grand double entrance doors,
 * center-screen 4-movement onboarding checklist, compact category dropdown,
 * mobile hold-to-walk touch controls, and a classic accessible wall fallback.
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
  const [mobileJoystick, setMobileJoystick] = useState<JoystickVector>({ x: 0, y: 0 });
  const [lookingAtWall, setLookingAtWall] = useState(false);
  const [hasClickedProject, setHasClickedProject] = useState(false);

  // Track all 4 corridor movements before automatically hiding the center-screen guidance
  const [doneGestures, setDoneGestures] = useState<Record<GalleryGesture, boolean>>({
    forward: false,
    backward: false,
    lookLeft: false,
    lookRight: false,
  });
  const [guidanceDismissed, setGuidanceDismissed] = useState(false);

  const completedCount = Object.values(doneGestures).filter(Boolean).length;
  const allGesturesDone = completedCount === GESTURE_ITEMS.length;

  useEffect(() => {
    if (!allGesturesDone) return;
    const id = window.setTimeout(() => setGuidanceDismissed(true), 1000);
    return () => window.clearTimeout(id);
  }, [allGesturesDone]);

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

  const handleSelectProject = useCallback((project: Project) => {
    setHasClickedProject(true);
    setOpen(project);
  }, []);
  const closeDrawer = useCallback(() => setOpen(null), []);
  const handleEnter = useCallback(() => setEntered(true), []);
  const handleExitLoop = useCallback(() => {
    setMobileJoystick({ x: 0, y: 0 });
    setLookingAtWall(false);
    setLoopFlash(true);
    setEntered(false);
    setActiveIndex(0);
    window.setTimeout(() => setLoopFlash(false), 450);
  }, []);
  const handleGestureDone = useCallback((gesture: GalleryGesture) => {
    setDoneGestures((prev) => (prev[gesture] ? prev : { ...prev, [gesture]: true }));
  }, []);
  const handleWebglFallback = useCallback(() => setMode("wall"), []);

  const numberLabel = String(safeIndex + 1).padStart(2, "0");
  const totalLabel = String(items.length).padStart(2, "0");

  return (
    <>
      {mode === "3d" ? (
        <section
          aria-labelledby="gallery-title"
          className="relative isolate flex h-[100dvh] flex-col overflow-hidden pt-nav md:pt-4"
        >
          {/* Full-bleed interactive 3D WebGL corridor stage */}
          <div
            role="region"
            aria-label="Interactive 3D exhibition corridor. Open the double doors, walk forward and backward, and drag to look left and right."
            className="absolute inset-0 z-0"
          >
            <GalleryCanvas
              className="h-full w-full"
              projects={items}
              activeIndex={safeIndex}
              jumpToken={jumpToken}
              entered={entered}
              paused={Boolean(open)}
              mobileJoystick={mobileJoystick}
              onEnter={handleEnter}
              onExitLoop={handleExitLoop}
              onGestureDone={handleGestureDone}
              onSideLookChange={setLookingAtWall}
              onActiveChange={setActiveIndex}
              onSelectProject={handleSelectProject}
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

          {/* ---------------- Unified dark rounded top bar (desktop pills + mobile dropdown) ---------------- */}
          <header className="container-editorial pointer-events-none relative z-20 pt-3 sm:pt-4">
            <div className="pointer-events-auto flex items-center justify-between gap-2 rounded-2xl border border-white/12 bg-[#161210]/92 px-3.5 py-2.5 shadow-lifted backdrop-blur-md sm:gap-4 sm:px-5 sm:py-3">
              <div className="min-w-0">
                <p className="eyebrow text-[10px] sm:text-[11px]">
                  Selected works<span className="hidden sm:inline"> · {items.length} on view</span>
                </p>
                <h1 id="gallery-title" className="truncate font-display text-lg text-foreground sm:text-2xl">
                  The <span className="text-lantern-gradient italic">gallery</span>
                </h1>
              </div>

              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
                {/* Desktop: side-by-side category filter pills */}
                <div
                  role="group"
                  aria-label="Filter by category"
                  className="hidden items-center gap-1.5 lg:flex"
                >
                  {FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={filter === f.id}
                      onClick={() => chooseFilter(f.id)}
                      className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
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

                {/* Mobile & tablet: compact dark category dropdown */}
                <div className="lg:hidden">
                  <CategoryDropdown value={filter} onChange={chooseFilter} />
                </div>

                {/* 3D Museum / 2D Wall view mode switcher */}
                <div
                  role="group"
                  aria-label="Gallery view mode"
                  className="inline-flex items-center rounded-full border border-lantern/40 bg-black/50 p-0.5 shadow-soft"
                >
                  <button
                    type="button"
                    aria-pressed={true}
                    onClick={() => setMode("3d")}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-lantern px-2.5 py-1 text-xs font-semibold text-primary-foreground sm:px-3"
                  >
                    <Box className="size-3.5" aria-hidden />
                    <span>3D</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={false}
                    onClick={() => setMode("wall")}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-foreground/85 transition-colors hover:bg-white/10 hover:text-lantern sm:px-3"
                  >
                    <LayoutGrid className="size-3.5 text-lantern" aria-hidden />
                    <span>2D Wall</span>
                  </button>
                </div>
              </div>
            </div>
          </header>

          {/* ---------------- Center-screen interactive guidance & contextual click tip ---------------- */}
          <div className="pointer-events-none relative z-10 flex flex-1 flex-col items-center justify-center gap-2.5 px-4">
            {entered && !guidanceDismissed && (
              <div
                role="status"
                aria-live="polite"
                className={`w-full max-w-[330px] rounded-2xl border border-white/15 bg-[#161210]/84 px-4 py-3.5 text-foreground shadow-lifted backdrop-blur-md transition-all duration-500 sm:max-w-[390px] sm:px-5 sm:py-4 ${
                  allGesturesDone ? "scale-95 border-lantern/60 opacity-0" : "scale-100 opacity-100"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-lantern">
                    {allGesturesDone ? "Ready to explore!" : "Try all controls"}
                  </p>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {completedCount} / {GESTURE_ITEMS.length}
                  </span>
                </div>

                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Drag anywhere on screen to look left &amp; right freely. Click any framed project to see its details.
                </p>

                <ul className="mt-2.5 grid grid-cols-2 gap-2">
                  {GESTURE_ITEMS.map((item) => {
                    const done = doneGestures[item.id];
                    return (
                      <li
                        key={item.id}
                        className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 transition-colors duration-300 ${
                          done
                            ? "border-lantern/60 bg-lantern/15 text-foreground"
                            : "border-white/10 bg-white/5 text-foreground/85"
                        }`}
                      >
                        <span
                          className={`grid size-4 shrink-0 place-items-center rounded-full border text-[10px] transition-colors ${
                            done
                              ? "border-lantern bg-lantern text-primary-foreground"
                              : "border-white/30 text-transparent"
                          }`}
                          aria-hidden
                        >
                          <Check className="size-2.5 stroke-[3]" />
                        </span>
                        <div className="min-w-0 leading-tight">
                          <p className="truncate text-xs font-medium">{item.label}</p>
                          <p className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">
                            <span className="hidden sm:inline">{item.hintDesktop}</span>
                            <span className="sm:hidden">{item.hintMobile}</span>
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="pointer-events-auto mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px] text-muted-foreground">
                  <span>Prefer browsing all at once?</span>
                  <button
                    type="button"
                    onClick={() => setMode("wall")}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 font-medium text-lantern underline-offset-2 hover:underline"
                  >
                    <LayoutGrid className="size-3" aria-hidden />
                    Switch to Wall view
                  </button>
                </div>
              </div>
            )}

            {/* Contextual center-screen tip when looking left/right toward project frames */}
            {entered && lookingAtWall && !hasClickedProject && !open && (
              <div
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-2 rounded-full border border-lantern/50 bg-[#161210]/88 px-4 py-2 text-xs font-medium text-foreground shadow-lifted backdrop-blur-md sm:text-sm"
              >
                <MousePointerClick className="size-4 shrink-0 text-lantern" aria-hidden />
                <span>Click any project picture directly to view its details</span>
              </div>
            )}
            {/* Roblox-style floating virtual joystick pinned to the bottom-left thumb zone on mobile/tablet */}
            {entered && !open && (
              <div className="pointer-events-auto absolute bottom-3 left-4 z-20 sm:left-6 lg:hidden">
                <MobileJoystick onChange={setMobileJoystick} />
              </div>
            )}
          </div>

          {/* ---------------- Bottom 2-mode entrance selector OR responsive curatorial plaque ---------------- */}
          {!entered ? (
            <footer className="container-editorial pointer-events-none relative z-10 pb-4 sm:pb-7">
              <div className="pointer-events-auto mx-auto flex max-w-xl flex-col items-center gap-3 rounded-2xl border border-lantern/25 bg-[#161210]/94 px-4 py-4 text-center shadow-lifted backdrop-blur-md sm:gap-4 sm:px-6 sm:py-5">
                <div>
                  <p className="eyebrow text-[10px] sm:text-[11px]">
                    2 Ways to Explore · {items.length} Works Inside
                  </p>
                  <h2 className="mt-1 font-display text-xl text-foreground sm:text-2xl">
                    Choose your gallery view
                  </h2>
                </div>

                {/* Explicit 2-Mode Visual Selector Cards */}
                <div className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={handleEnter}
                    className="group flex cursor-pointer items-center gap-3 rounded-xl border border-lantern/70 bg-lantern px-4 py-3 text-left text-primary-foreground shadow-lantern transition-transform duration-200 hover:-translate-y-0.5 hover:bg-lantern-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-black/15">
                      <DoorOpen className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm font-bold leading-tight">
                        3D Museum Walk
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-primary-foreground/80">
                        Open the doors &amp; walk the corridor
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMode("wall")}
                    className="group flex cursor-pointer items-center gap-3 rounded-xl border border-white/18 bg-white/6 px-4 py-3 text-left text-foreground transition-all duration-200 hover:-translate-y-0.5 hover:border-lantern/60 hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-lantern/30 bg-lantern/12 text-lantern">
                      <LayoutGrid className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm font-semibold leading-tight group-hover:text-lantern">
                        2D Classic Wall
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">
                        Browse all {items.length} projects at a glance
                      </span>
                    </span>
                  </button>
                </div>

                <p className="font-mono text-[10px] text-muted-foreground/80 sm:text-[11px]">
                  You can switch between 3D &amp; 2D Wall anytime from the top bar
                </p>
              </div>
            </footer>
          ) : (
            activeProject && (
              <footer className="container-editorial pointer-events-none relative z-10 pb-3.5 sm:pb-6">
                <div className="pointer-events-auto flex flex-col gap-3 rounded-2xl border border-white/12 bg-[#161210]/92 px-4 py-3 shadow-lifted backdrop-blur-md sm:gap-4 sm:px-6 sm:py-4 lg:flex-row lg:items-center lg:justify-between">
                  {/* Active exhibit plaque */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-lantern">
                        No.{numberLabel} <span className="text-muted-foreground">/ {totalLabel}</span>
                      </span>
                      <span aria-hidden className="h-1 w-1 rounded-full bg-white/25" />
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground sm:text-[11px]">
                        {safeIndex % 2 === 0 ? "Left wall" : "Right wall"} · {activeProject.category} · {projectYear(activeProject)}
                      </span>
                      {activeProject.status && (
                        <span className="rounded-full bg-lantern/15 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-lantern">
                          {activeProject.status}
                        </span>
                      )}
                    </div>

                    <h2 className="mt-0.5 truncate font-display text-lg text-foreground sm:mt-1 sm:text-2xl">
                      {activeProject.title}
                    </h2>

                    <p className="mt-1 hidden max-w-2xl truncate text-sm text-muted-foreground sm:block">
                      {projectSummary(activeProject)}
                    </p>
                  </div>

                  {/* Actions + mobile hold-to-walk buttons + desktop jump dots & arrows */}
                  <div className="flex items-center justify-between gap-2 sm:gap-3 lg:shrink-0">
                    <button
                      type="button"
                      onClick={() => handleSelectProject(activeProject)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-lantern px-4 py-2 text-xs font-semibold text-primary-foreground shadow-lantern transition-transform duration-200 hover:-translate-y-0.5 hover:bg-lantern-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-2 sm:px-5 sm:py-2.5 sm:text-sm"
                    >
                      Inspect notes
                      <ArrowUpRight className="size-3.5 sm:size-4" aria-hidden />
                    </button>

                    {/* Mobile Prev / Next quick-jump buttons (complements the analog joystick) */}
                    <div className="flex items-center gap-1.5 sm:hidden">
                      <button
                        type="button"
                        onClick={() => step(-1)}
                        disabled={safeIndex <= 0}
                        aria-label="Previous piece"
                        className="grid size-9 place-items-center rounded-full border border-white/20 bg-white/8 text-foreground transition-colors hover:border-lantern hover:text-lantern disabled:opacity-35"
                      >
                        <ArrowLeft className="size-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => step(1)}
                        disabled={safeIndex >= items.length - 1}
                        aria-label="Next piece"
                        className="grid size-9 place-items-center rounded-full border border-white/20 bg-white/8 text-foreground transition-colors hover:border-lantern hover:text-lantern disabled:opacity-35"
                      >
                        <ArrowRight className="size-4" aria-hidden />
                      </button>
                    </div>

                    {/* Desktop exhibit jump dots */}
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

                    {/* Desktop Prev / Next arrows */}
                    <div className="hidden items-center gap-2 sm:flex">
                      <button
                        type="button"
                        onClick={() => step(-1)}
                        disabled={safeIndex <= 0}
                        aria-label="Previous piece"
                        className="grid size-10 place-items-center rounded-full border border-white/15 bg-white/5 text-foreground transition-colors hover:border-lantern hover:text-lantern disabled:opacity-35 disabled:hover:border-white/15 disabled:hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <ArrowLeft className="size-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        onClick={() => step(1)}
                        disabled={safeIndex >= items.length - 1}
                        aria-label="Next piece"
                        className="grid size-10 place-items-center rounded-full border border-white/15 bg-white/5 text-foreground transition-colors hover:border-lantern hover:text-lantern disabled:opacity-35 disabled:hover:border-white/15 disabled:hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <ArrowRight className="size-4" aria-hidden />
                      </button>
                    </div>
                  </div>
                </div>
              </footer>
            )
          )}
        </section>
      ) : (
        /* ---------------- Classic accessible 2D wall fallback ---------------- */
        <section aria-labelledby="gallery-title" className="relative pt-nav md:pt-10">
          <div aria-hidden className="lantern-halo pointer-events-none absolute -top-40 left-1/4 h-96 w-1/2 opacity-50" />

          <header className="container-editorial relative pb-10 pt-6 sm:pt-8">
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/12 bg-[#161210]/92 px-4 py-3 shadow-lifted sm:px-6 sm:py-4">
              <div className="min-w-0">
                <p className="eyebrow text-[10px] sm:text-[11px]">
                  Selected works<span className="hidden sm:inline"> · {items.length} on view</span>
                </p>
                <h1 id="gallery-title" className="mt-0.5 truncate font-display text-xl text-foreground sm:text-3xl">
                  The <span className="text-lantern-gradient italic">gallery</span>
                </h1>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <div role="group" aria-label="Filter by category" className="hidden items-center gap-1.5 lg:flex">
                  {FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={filter === f.id}
                      onClick={() => chooseFilter(f.id)}
                      className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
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

                <div className="lg:hidden">
                  <CategoryDropdown value={filter} onChange={chooseFilter} />
                </div>

                <div
                  role="group"
                  aria-label="Gallery view mode"
                  className="inline-flex items-center rounded-full border border-lantern/40 bg-black/50 p-0.5 shadow-soft"
                >
                  <button
                    type="button"
                    aria-pressed={false}
                    onClick={() => setMode("3d")}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-foreground/85 transition-colors hover:bg-white/10 hover:text-lantern sm:px-3"
                  >
                    <Box className="size-3.5 text-lantern" aria-hidden />
                    <span>3D</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={true}
                    onClick={() => setMode("wall")}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-lantern px-2.5 py-1 text-xs font-semibold text-primary-foreground sm:px-3"
                  >
                    <LayoutGrid className="size-3.5" aria-hidden />
                    <span>2D Wall</span>
                  </button>
                </div>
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
