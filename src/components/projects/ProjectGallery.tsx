"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import type { Project } from "@/data/portfolio";
import { useMediaQuery, usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import Exhibit from "./Exhibit";
import ProjectDrawer from "./ProjectDrawer";
import { FILTERS, filterProjects, type Filter } from "./gallery";

/**
 * The gallery wall.
 *
 * Desktop (lg+): the section is as tall as the track is wide, and a sticky
 * full-screen viewport slides the track sideways as you scroll down. The wheel,
 * trackpad, scrollbar, keyboard, drag and arrow buttons all just move the page,
 * so nothing is hijacked. Mobile: the same exhibits stack vertically.
 */
export default function ProjectGallery() {
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const reducedMotion = usePrefersReducedMotion();

  const [filter, setFilter] = useState<Filter>("All");
  const [open, setOpen] = useState<Project | null>(null);
  const [distance, setDistance] = useState(0); // horizontal overflow in px
  const items = filterProjects(filter);

  const sectionRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLSpanElement>(null);

  // Measure how far the track has to travel.
  useLayoutEffect(() => {
    const track = trackRef.current;
    const viewport = viewportRef.current;
    if (!isDesktop || !track || !viewport) {
      setDistance(0);
      return;
    }
    const measure = () => setDistance(Math.max(0, track.scrollWidth - viewport.clientWidth));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(track);
    ro.observe(viewport);
    return () => ro.disconnect();
  }, [isDesktop, filter]);

  // Page scroll → track position, eased with a small lerp.
  useEffect(() => {
    const track = trackRef.current;
    if (!isDesktop || !track) {
      if (track) track.style.transform = "";
      return;
    }
    let current = -1;
    let frame = 0;
    const target = () => {
      const top = sectionRef.current?.getBoundingClientRect().top ?? 0;
      return Math.min(1, Math.max(0, distance ? -top / distance : 0));
    };
    const tick = () => {
      const t = target();
      current = current < 0 || reducedMotion ? t : current + (t - current) * 0.14;
      if (Math.abs(t - current) < 0.0005) current = t;
      track.style.transform = `translate3d(${-current * distance}px,0,0)`;
      if (barRef.current) barRef.current.style.transform = `scaleX(${current})`;
      if (counterRef.current) {
        const n = track.querySelectorAll("[data-exhibit]").length;
        counterRef.current.textContent = String(Math.min(n, Math.round(current * (n - 1)) + 1)).padStart(2, "0");
      }
      frame = current === t ? 0 : requestAnimationFrame(tick);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };
    tick();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [isDesktop, distance, reducedMotion]);

  const sectionTop = () => (sectionRef.current?.getBoundingClientRect().top ?? 0) + window.scrollY;

  /** Scroll the page so the track shows `x` px of travel. */
  const scrollToTravel = useCallback(
    (x: number) => {
      window.scrollTo({
        top: sectionTop() + Math.min(distance, Math.max(0, x)),
        behavior: reducedMotion ? "instant" : "smooth",
      });
    },
    [distance, reducedMotion],
  );

  /** Each exhibit's travel position, measured from the first one. */
  const exhibitOffsets = () => {
    const els = [...(trackRef.current?.querySelectorAll<HTMLElement>("[data-exhibit]") ?? [])];
    return els.map((el) => el.offsetLeft - els[0].offsetLeft);
  };

  const step = (dir: 1 | -1) => {
    const travelled = Math.max(0, window.scrollY - sectionTop());
    const offsets = exhibitOffsets();
    const next =
      dir === 1 ? offsets.find((o) => o > travelled + 8) : [...offsets].reverse().find((o) => o < travelled - 8);
    scrollToTravel(next ?? (dir === 1 ? distance : 0));
  };

  // Keyboard focus into an off-screen exhibit brings it into view.
  const onFocusExhibit = (el: HTMLElement) => {
    const first = trackRef.current?.querySelector<HTMLElement>("[data-exhibit]");
    if (!isDesktop || !first) return;
    scrollToTravel(el.offsetLeft - first.offsetLeft);
  };

  // Drag to pan: horizontal drag distance maps 1:1 onto page scroll.
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!isDesktop || e.pointerType !== "mouse" || e.button !== 0) return;
    drag.current = { x: e.clientX, y: window.scrollY, moved: false };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 6) return;
    if (!d.moved) {
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    window.scrollTo({ top: d.y - dx, behavior: "instant" });
  };
  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    // Leave `moved` set for the click that follows, then clear it.
    setTimeout(() => (drag.current = null), 0);
  };
  const onClickCapture = (e: MouseEvent) => {
    if (drag.current?.moved) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const choose = (f: Filter) => {
    if (f === filter) return;
    setFilter(f);
    if (isDesktop && sectionRef.current && window.scrollY > sectionTop()) {
      window.scrollTo({ top: sectionTop(), behavior: "instant" });
    }
  };

  const closeDrawer = useCallback(() => setOpen(null), []);

  return (
    <>
      <section
        ref={sectionRef}
        aria-labelledby="gallery-title"
        className="relative"
        style={isDesktop && distance ? { height: `calc(100svh + ${distance}px)` } : undefined}
      >
        <div
          ref={viewportRef}
          className="relative flex flex-col overflow-hidden pt-nav lg:sticky lg:top-0 lg:h-[100svh]"
        >
          {/* Wall wash */}
          <div aria-hidden className="lantern-halo absolute -top-40 left-1/4 h-96 w-1/2 opacity-60" />

          <header className="container-editorial relative pb-8 pt-10 lg:flex lg:items-end lg:justify-between lg:gap-10 lg:pb-4 lg:pt-6">
            <div>
              <p className="eyebrow">Selected works · {items.length} on view</p>
              <h1 id="gallery-title" className="mt-3 font-display text-display-md text-foreground lg:text-display-sm">
                The <span className="text-lantern-gradient italic">gallery</span>
              </h1>
              <p className="mt-3 max-w-prose text-muted-foreground lg:[@media(max-height:820px)]:hidden">
                Things I&apos;ve built, hung like prints on a studio wall.{" "}
                <span className="hidden lg:inline">Scroll, drag or use the arrows to walk through; click a piece to read its notes.</span>
                <span className="lg:hidden">Tap any piece to read its notes.</span>
              </p>
            </div>

            <div
              role="group"
              aria-label="Filter by category"
              className="-mx-1 mt-6 flex gap-2 overflow-x-auto px-1 pb-1 lg:mt-0 lg:shrink-0"
            >
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  onClick={() => choose(f.id)}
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
          </header>

          {/* Track */}
          <div className="relative flex-1 lg:flex lg:items-center">
            <div
              ref={trackRef}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onClickCapture={onClickCapture}
              onDragStart={(e) => e.preventDefault()}
              className="container-editorial flex flex-col gap-20 pb-24 pt-6 will-change-transform [--exhibit-w:min(50vw,max(400px,calc((100svh-36rem)*1.6)))] lg:[@media(max-height:820px)]:[--exhibit-w:min(50vw,max(360px,calc((100svh-29rem)*1.6)))] lg:w-max lg:max-w-none lg:flex-row lg:items-start lg:gap-24 lg:pb-0 lg:pl-[max(4rem,calc((100vw-1240px)/2+4rem))] lg:pr-[max(4rem,calc((100vw-1240px)/2+4rem))] lg:pt-5 lg:select-none lg:cursor-grab lg:active:cursor-grabbing"
            >
              {items.map((p, i) => (
                <Exhibit
                  key={p.slug}
                  project={p}
                  index={i}
                  tilt={!reducedMotion}
                  onOpen={setOpen}
                  onFocusExhibit={onFocusExhibit}
                />
              ))}

              {/* Closing plaque */}
              <aside className="flex w-full shrink-0 flex-col justify-center border-t border-border pt-10 lg:w-72 lg:self-stretch lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
                <p className="eyebrow">End of exhibition</p>
                <p className="mt-3 font-display text-2xl text-foreground">Thanks for walking through.</p>
                <div className="mt-6 flex flex-wrap gap-3 text-sm">
                  <Link href="/#about" className="rounded-full border border-border px-4 py-2 hover:border-lantern hover:text-lantern">
                    Visit the studio
                  </Link>
                  <Link href="/#contact" className="rounded-full bg-primary px-4 py-2 text-primary-foreground">
                    Say hello
                  </Link>
                </div>
              </aside>
            </div>
          </div>

          {/* Desktop controls */}
          <div className="container-editorial relative hidden items-center gap-6 pb-6 pt-2 lg:flex">
            <span className="font-mono text-xs text-muted-foreground" aria-hidden>
              <span ref={counterRef} className="text-foreground">01</span> / {String(items.length).padStart(2, "0")}
            </span>
            <div className="h-px flex-1 bg-border" aria-hidden>
              <div ref={barRef} className="h-px origin-left scale-x-0 bg-lantern" />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label="Previous piece"
                className="grid size-10 place-items-center rounded-full border border-border text-foreground transition-colors hover:border-lantern hover:text-lantern focus-visible:outline-2 focus-visible:outline-ring"
              >
                <ArrowLeft className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label="Next piece"
                className="grid size-10 place-items-center rounded-full border border-border text-foreground transition-colors hover:border-lantern hover:text-lantern focus-visible:outline-2 focus-visible:outline-ring"
              >
                <ArrowRight className="size-4" aria-hidden />
              </button>
            </div>
          </div>
        </div>
      </section>

      <ProjectDrawer project={open} onClose={closeDrawer} reducedMotion={reducedMotion} />
    </>
  );
}
