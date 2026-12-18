"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Briefcase, Code2, MousePointerClick, PenTool, ScanSearch, User, type LucideIcon } from "lucide-react";
import { DeskCanvas } from "@/components/three";
import ChapterContent from "./ChapterContent";
import { CHAPTERS, getChapter, isChapterId, type ChapterId, type DeskView } from "./chapters";

const ICONS: Record<ChapterId, LucideIcon> = {
  about: User,
  "tech-stack": Code2,
  design: PenTool,
  experience: Briefcase,
};

/**
 * Split-screen "guided desk".
 *  - Desktop: header, numbered chapter list and content on the left; the 3D desk
 *    sticks on the right and zooms to whichever chapter is selected.
 *  - Mobile: the desk and a row of chapter tabs stick under the navbar; the
 *    content scrolls beneath like a normal page.
 * Usable as the /about page or as a section (it renders its own <section id>).
 */
export default function AboutExperience({ headingLevel = 1 }: { headingLevel?: 1 | 2 }) {
  const [active, setActive] = useState<ChapterId>("about");
  const [view, setView] = useState<DeskView>("overview");
  const panelRef = useRef<HTMLDivElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Partial<Record<ChapterId, HTMLButtonElement | null>>>({});
  const reduceMotion = useReducedMotion();

  // Deep links: /about#tech-stack opens that chapter, zoomed in.
  useEffect(() => {
    const fromHash = () => {
      const id = window.location.hash.slice(1);
      if (isChapterId(id)) {
        setActive(id);
        setView(id);
      }
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  // Keep the selected tab visible in the horizontally scrolling mobile row.
  useEffect(() => {
    const tab = tabRefs.current[active];
    const list = tab?.parentElement;
    if (!tab || !list || list.scrollWidth <= list.clientWidth) return;
    const offset = tab.getBoundingClientRect().left - list.getBoundingClientRect().left;
    const centered = offset - (list.clientWidth - tab.offsetWidth) / 2;
    list.scrollBy({ left: centered, behavior: reduceMotion ? "auto" : "smooth" });
  }, [active, reduceMotion]);

  const select = useCallback((id: ChapterId) => {
    setActive(id);
    setView(id);
    window.history.replaceState(null, "", `#${id}`);

    // If the reader is deep in a long chapter, bring the new one's top into view.
    const panel = panelRef.current;
    if (!panel) return;
    const stickyBottom = stickyRef.current?.getBoundingClientRect().bottom ?? 0;
    const desktop = window.matchMedia("(min-width: 1024px)").matches;
    const limit = desktop ? 96 : stickyBottom;
    if (panel.getBoundingClientRect().top < limit) {
      panel.scrollIntoView({ block: "start", behavior: reduceMotion ? "auto" : "smooth" });
    }
  }, [reduceMotion]);

  // Roving focus for the tab list: arrows move and select, Home/End jump.
  const onTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const keys: Record<string, number> = {
      ArrowDown: index + 1,
      ArrowRight: index + 1,
      ArrowUp: index - 1,
      ArrowLeft: index - 1,
      Home: 0,
      End: CHAPTERS.length - 1,
    };
    if (!(e.key in keys)) return;
    e.preventDefault();
    const next = CHAPTERS[(keys[e.key] + CHAPTERS.length) % CHAPTERS.length];
    select(next.id);
    tabRefs.current[next.id]?.focus();
  };

  const chapter = getChapter(active);
  const Heading = headingLevel === 1 ? "h1" : "h2";
  const ChapterHeading = headingLevel === 1 ? "h2" : "h3";

  return (
    <section id="about-experience" aria-labelledby="about-title" className="relative">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="lantern-halo absolute right-[-10%] top-[8%] h-[70vmin] w-[70vmin] rounded-full opacity-70" />
      </div>

      <div className="about-layout container-editorial pb-section pt-nav lg:gap-x-16">
        {/* ---------- Header ---------- */}
        <header className="[grid-area:header] pb-6 pt-10 lg:pb-8 lg:pt-16">
          <p className="eyebrow mb-4">About &amp; Experience</p>
          <Heading id="about-title" className="text-display-sm lg:text-display-md">
            Step into my <span className="text-lantern-gradient italic">studio</span>
          </Heading>
          <p className="mt-4 max-w-prose text-muted-foreground">
            Pick a chapter below. The camera moves to that spot on my desk, and the details appear underneath.
          </p>
        </header>

        {/* ---------- Sticky on mobile: desk + tabs. On desktop the children join the grid. ---------- */}
        <div ref={stickyRef} className="sticky top-nav z-20 -mx-[clamp(1.5rem,4vw,4rem)] bg-background/95 backdrop-blur-md lg:contents">
          {/* 3D desk */}
          <div className="relative [grid-area:stage] lg:sticky lg:top-nav lg:h-[calc(100dvh-4.5rem)] lg:self-start lg:py-6">
            <div className="relative h-[30svh] min-h-[210px] overflow-hidden border-b border-border lg:h-full lg:rounded-2xl lg:border lg:bg-surface-sunken/40">
              <DeskCanvas className="absolute inset-0" view={view} active={active} onSelect={select} />

              {/* Overview toggle */}
              <button
                type="button"
                onClick={() => setView("overview")}
                disabled={view === "overview"}
                className="glass-warm absolute right-3 top-3 z-10 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-foreground shadow-soft transition-opacity disabled:pointer-events-none disabled:opacity-0 lg:right-4 lg:top-4"
              >
                <ScanSearch aria-hidden size={14} className="text-lantern" />
                Whole desk
              </button>

              {/* What-to-do hint (desktop only; mobile has the tabs right below) */}
              <p className="glass-warm pointer-events-none absolute bottom-4 left-1/2 hidden -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs text-muted-foreground shadow-soft lg:flex">
                <MousePointerClick aria-hidden size={14} className="text-lantern" />
                Choose a chapter on the left, or click a numbered pin
              </p>
            </div>
          </div>

          {/* Chapter list: horizontal tabs on mobile, numbered list on desktop */}
          <nav aria-label="About chapters" className="[grid-area:nav]">
            <div
              role="tablist"
              className="flex gap-2 overflow-x-auto px-[clamp(1.5rem,4vw,4rem)] py-3 [scrollbar-width:none] lg:flex-col lg:gap-1 lg:overflow-visible lg:p-0"
            >
              {CHAPTERS.map((c, i) => {
                const selected = c.id === active;
                const Icon = ICONS[c.id];
                return (
                  <button
                    key={c.id}
                    ref={(el) => {
                      tabRefs.current[c.id] = el;
                    }}
                    role="tab"
                    id={`tab-${c.id}`}
                    aria-selected={selected}
                    aria-controls="chapter-panel"
                    tabIndex={selected ? 0 : -1}
                    onClick={() => select(c.id)}
                    onKeyDown={(e) => onTabKeyDown(e, i)}
                    className={`group relative flex shrink-0 items-center gap-3 rounded-full border px-4 py-2.5 text-left text-sm transition-colors duration-200 lg:w-full lg:rounded-xl lg:border-transparent lg:px-4 lg:py-3.5 ${
                      selected
                        ? "border-lantern bg-lantern text-primary-foreground lg:border-border lg:bg-surface-raised lg:text-foreground"
                        : "border-border bg-surface text-muted-foreground hover:text-foreground lg:bg-transparent lg:hover:bg-surface/70"
                    }`}
                  >
                    {selected && (
                      <motion.span
                        layoutId="chapter-marker"
                        aria-hidden
                        className="absolute inset-y-3 left-0 hidden w-0.5 rounded-full bg-lantern lg:block"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      />
                    )}
                    <span className={`font-mono text-xs ${selected ? "lg:text-lantern" : "text-lantern/80"}`}>{c.number}.</span>
                    <span className="flex flex-col">
                      <span className="whitespace-nowrap font-medium lg:font-display lg:text-lg">{c.title}</span>
                      <span className="hidden text-xs text-muted-foreground lg:block">{c.teaser}</span>
                    </span>
                    <Icon
                      aria-hidden
                      size={16}
                      className={`ml-auto hidden shrink-0 transition-colors lg:block ${selected ? "text-lantern" : "text-muted-foreground/60 group-hover:text-muted-foreground"}`}
                    />
                  </button>
                );
              })}
            </div>
          </nav>
        </div>

        {/* ---------- Active chapter ---------- */}
        <div
          ref={panelRef}
          id="chapter-panel"
          role="tabpanel"
          aria-labelledby={`tab-${active}`}
          className="scroll-mt-[calc(4.5rem+30svh+4rem)] pt-8 [grid-area:panel] lg:scroll-mt-24 lg:pt-10"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={active}
              initial={reduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="mb-6 flex items-baseline gap-3 border-b border-border pb-4">
                <span className="font-mono text-sm text-lantern">{chapter.number}</span>
                <ChapterHeading className="text-3xl">{chapter.title}</ChapterHeading>
                <span className="ml-auto hidden text-xs text-muted-foreground sm:block">on the {chapter.objectLabel}</span>
              </div>
              <ChapterContent id={active} />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
