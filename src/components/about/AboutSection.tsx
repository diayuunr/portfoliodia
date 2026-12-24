"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { MousePointerClick, X } from "lucide-react";
import { DeskCanvas, type Insets } from "@/components/three";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import ChapterContent from "./ChapterContent";
import { CHAPTERS, getChapter, type ChapterId } from "./chapters";

const MOBILE_NAV_H = 72; // mobile top navbar height (h-nav = 4.5rem)
const DESKTOP_TOP_INSET = 24; // subtle top breathing room on desktop (navbar sits on the left)

/**
 * Home-page "About" section: the whole studio desk fills the screen as the
 * background, with only a title, a one-line guide and numbered chapters on top.
 * Picking a chapter (list, pin on the desk, or the object itself) zooms the
 * camera to its object and opens the description: a side panel on desktop,
 * a bottom sheet on mobile. Closing returns to the whole desk.
 */
export default function AboutSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastTrigger = useRef<HTMLElement | null>(null);

  const [active, setActive] = useState<ChapterId | null>(null);
  const [near, setNear] = useState(false);
  const [layout, setLayout] = useState({ w: 0, h: 0, titleRight: 0, titleBottom: 0, navTop: 0 });
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const reduceMotion = useReducedMotion();

  // Load the 3D desk only once the section is about a screen away.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "100% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Measure the overlays so the camera frames the desk in the space they leave free.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const measure = () => {
      const s = section.getBoundingClientRect();
      const t = titleRef.current?.getBoundingClientRect();
      const n = navRef.current?.getBoundingClientRect();
      setLayout({
        w: s.width,
        h: s.height,
        titleRight: t ? t.right - s.left : 0,
        titleBottom: t ? t.bottom - s.top : 0,
        navTop: n ? n.top - s.top : s.height,
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    [section, titleRef.current, navRef.current].forEach((el) => el && ro.observe(el));
    return () => ro.disconnect();
  }, []);

  const open = useCallback((id: ChapterId) => {
    if (document.activeElement instanceof HTMLElement) lastTrigger.current = document.activeElement;
    setActive(id);
  }, []);

  const close = useCallback(() => {
    setActive(null);
    lastTrigger.current?.focus?.({ preventScroll: true });
  }, []);

  // Escape closes; focus moves into the panel when it opens.
  useEffect(() => {
    if (!active) return;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, close]);

  const panelW = Math.min(460, layout.w * 0.42);
  const insets: Insets = isDesktop
    ? active
      ? { top: DESKTOP_TOP_INSET, right: panelW + 40, bottom: 0, left: 0 }
      : { top: DESKTOP_TOP_INSET, right: 0, bottom: 0, left: layout.titleRight }
    : active
      ? { top: MOBILE_NAV_H, right: 0, bottom: layout.h * 0.6, left: 0 }
      : { top: layout.titleBottom, right: 0, bottom: layout.h - layout.navTop, left: 0 };

  const chapter = active ? getChapter(active) : null;

  return (
    <section
      ref={sectionRef}
      id="about"
      aria-labelledby="about-title"
      className="relative isolate h-dvh min-h-[600px] scroll-mt-0 overflow-hidden"
    >
      {/* ---------- The desk, as the whole background ---------- */}
      <div className="absolute inset-0">
        {near && (
          <DeskCanvas className="absolute inset-0" view={active ?? "overview"} active={active} onSelect={open} insets={insets} />
        )}
      </div>

      {/* Soft fades so the title stays readable and the section blends into its neighbours */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-linear-to-b from-background to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 bg-linear-to-t from-background to-transparent" />
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-y-0 left-0 hidden w-1/2 bg-linear-to-r from-background/90 to-transparent transition-opacity duration-500 lg:block ${active ? "opacity-0" : "opacity-100"}`}
      />

      {/* ---------- Title, guide and chapters (hidden while a chapter is open) ---------- */}
      <div
        inert={active !== null}
        className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${active ? "opacity-0" : "opacity-100"}`}
      >
        <div className="container-editorial flex h-full flex-col justify-between pb-10 pt-[calc(4.5rem+1.25rem)] sm:pb-10 md:pt-12 lg:justify-start lg:pb-6 lg:pt-24">
          <div ref={titleRef} className="flex flex-col items-center text-center lg:w-[min(36vw,440px)] lg:items-start lg:text-left">
            <p className="eyebrow mb-2 lg:mb-3">About Diayu</p>
            <h2 id="about-title" className="text-[1.7rem] leading-[1.1] text-foreground sm:text-[2.1rem] lg:text-display-sm">
              <span className="text-lantern-gradient italic">My desk,</span> my work.
            </h2>
            <p className="mt-2 flex items-center justify-center gap-2 text-[11px] text-muted-foreground sm:text-xs lg:mt-4 lg:justify-start lg:text-sm">
              <MousePointerClick aria-hidden size={15} className="shrink-0 text-lantern lg:size-4" />
              <span className="hidden lg:inline">Click a numbered pin on the desk, or a chapter below.</span>
              <span className="lg:hidden">Tap a pin or chapter below.</span>
            </p>
          </div>

          <nav ref={navRef} aria-label="Studio chapters" className="lg:mt-10 lg:w-[min(36vw,440px)]">
            <ul className="grid grid-cols-2 gap-2 lg:flex lg:flex-col lg:gap-1">
              {CHAPTERS.map((c) => (
                <li key={c.id} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => open(c.id)}
                    className="group pointer-events-auto flex w-full items-center gap-2.5 rounded-xl border border-border bg-surface/85 px-3 py-2 text-left text-xs backdrop-blur-md transition-colors hover:border-lantern/60 sm:gap-3 sm:px-3.5 sm:py-2.5 sm:text-sm lg:border-transparent lg:bg-transparent lg:px-3 lg:py-3 lg:backdrop-blur-none lg:hover:bg-surface/60"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-lantern/15 font-mono text-[10px] font-semibold text-lantern transition-colors group-hover:bg-lantern group-hover:text-primary-foreground sm:h-7 sm:w-7 sm:text-[11px]">
                      {c.number}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-medium lg:font-display lg:text-lg">{c.title}</span>
                      <span className="hidden text-xs text-muted-foreground lg:block">{c.teaser}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>

      {/* ---------- Description panel: side panel on desktop, bottom sheet on mobile ---------- */}
      <AnimatePresence>
        {chapter && (
          <motion.aside
            key="chapter-panel"
            aria-labelledby="chapter-title"
            initial={reduceMotion ? { opacity: 0 } : isDesktop ? { opacity: 0, x: 48 } : { y: "100%" }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : isDesktop ? { opacity: 0, x: 48 } : { y: "100%" }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-x-0 bottom-0 z-30 border border-border bg-surface/95 backdrop-blur-xl flex h-[60svh] flex-col rounded-t-2xl shadow-lifted lg:inset-x-auto lg:bottom-6 lg:right-6 lg:top-6 lg:h-auto lg:w-[min(460px,42vw)] lg:rounded-2xl"
          >
            {/* Header: chapter switcher + close */}
            <div className="flex items-center gap-2 border-b border-border px-4 py-3 lg:px-5">
              <span aria-hidden className="absolute left-1/2 top-1.5 h-1 w-10 -translate-x-1/2 rounded-full bg-foreground/20 lg:hidden" />
              <div className="flex gap-1.5" role="group" aria-label="Switch chapter">
                {CHAPTERS.map((c) => {
                  const current = c.id === chapter.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setActive(c.id)}
                      aria-label={`${c.number}. ${c.title}`}
                      aria-current={current ? "true" : undefined}
                      className={`flex h-8 w-8 items-center justify-center rounded-full font-mono text-[11px] font-semibold transition-colors ${
                        current ? "bg-lantern text-primary-foreground" : "bg-surface text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {c.number}
                    </button>
                  );
                })}
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={close}
                className="ml-auto flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-surface hover:text-foreground"
              >
                Whole desk
                <X aria-hidden size={16} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-24 pt-5 lg:px-6 lg:pb-10">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={chapter.id}
                  initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                >
                  <div className="mb-6 flex items-baseline gap-3">
                    <span className="font-mono text-sm text-lantern">{chapter.number}</span>
                    <h3 id="chapter-title" className="text-3xl">
                      {chapter.title}
                    </h3>
                  </div>
                  <ChapterContent id={chapter.id} />
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </section>
  );
}
