"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, DoorOpen } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { DoorsCanvas, type Insets } from "@/components/three";
import { FILTERS } from "@/components/projects/gallery";
import { projects } from "@/data/portfolio";
import { useMediaQuery, usePrefersReducedMotion } from "@/hooks/useMediaQuery";

const wings = FILTERS.filter((f) => f.id !== "All");
const MOBILE_NAV_H = 72; // mobile top navbar height (h-nav = 4.5rem)
const DESKTOP_TOP_INSET = 24; // subtle top breathing room on desktop (navbar sits on the left)

/**
 * Home-page "Gallery" CTA section styled to match AboutSection:
 * the interactive 3D grand double doors diorama fills the full viewport as the
 * background, blended softly into the studio theme and framed cleanly in the
 * free viewport area away from the floating editorial copy.
 */
export default function GalleryCta() {
  const router = useRouter();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const reducedMotion = usePrefersReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);

  const [near, setNear] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [opening, setOpening] = useState(false);
  const [layout, setLayout] = useState({ w: 0, h: 0, copyLeft: 0, copyTop: 0 });

  // Lazy-mount the 3D doors diorama once the section is about a screen away (matching AboutSection).
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), {
      rootMargin: "100% 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Measure the copy overlay so the 3D camera frames the doors cleanly in the free space.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const measure = () => {
      const s = section.getBoundingClientRect();
      const c = copyRef.current?.getBoundingClientRect();
      setLayout({
        w: s.width,
        h: s.height,
        copyLeft: c ? c.left - s.left : s.width,
        copyTop: c ? c.top - s.top : s.height,
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    [section, copyRef.current].forEach((el) => el && ro.observe(el));
    return () => ro.disconnect();
  }, []);

  const insets: Insets =
    layout.w > 0 && layout.h > 0
      ? isDesktop
        ? { top: DESKTOP_TOP_INSET, right: Math.max(0, layout.w - layout.copyLeft + 44), bottom: 0, left: 0 }
        : { top: MOBILE_NAV_H, right: 0, bottom: Math.max(0, layout.h - layout.copyTop + 20), left: 0 }
      : { top: MOBILE_NAV_H, right: 0, bottom: 0, left: 0 };

  const triggerEnter = useCallback(() => {
    if (opening) return;
    if (reducedMotion) {
      router.push("/projects");
      return;
    }
    setOpening(true);
    window.setTimeout(() => router.push("/projects"), 750);
  }, [opening, reducedMotion, router]);

  const onLinkClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (reducedMotion || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    triggerEnter();
  };

  return (
    <section
      ref={sectionRef}
      id="gallery"
      aria-labelledby="gallery-cta-title"
      className="relative isolate h-dvh min-h-[640px] scroll-mt-0 overflow-hidden"
    >
      {/* Subtle warm lantern halo behind the 3D doors so the scene melts into the studio atmosphere */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="lantern-halo absolute left-1/2 top-[12%] h-[68vmin] w-[68vmin] -translate-x-1/2 rounded-full opacity-55 lg:left-[26%] lg:top-[18%]" />
      </div>

      {/* ---------- Full-screen 3D Grand Double Doors background ---------- */}
      <div className="absolute inset-0">
        {near && (
          <DoorsCanvas
            className="absolute inset-0"
            hovered={hovered}
            opening={opening}
            insets={insets}
            onHoverChange={setHovered}
            onEnter={triggerEnter}
          />
        )}
      </div>

      {/* Soft studio fades blending the 3D entrance seamlessly into neighbouring sections */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-linear-to-b from-background via-background/35 to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-background via-background/80 to-transparent lg:h-1/3 lg:via-background/35" />
      <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 hidden w-24 bg-linear-to-r from-background/80 to-transparent lg:block" />
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-y-0 right-0 hidden w-3/5 bg-linear-to-l from-background via-background/85 to-transparent transition-opacity duration-500 lg:block ${
          opening ? "opacity-0" : "opacity-100"
        }`}
      />

      {/* Brief warm sunlit transition veil when stepping through the doors */}
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-0 z-20 bg-[#fff5e2] transition-opacity duration-700 ${
          opening ? "opacity-80" : "opacity-0"
        }`}
      />

      {/* ---------- Floating editorial copy & interactive CTA ---------- */}
      <div
        className={`pointer-events-none absolute inset-0 z-10 transition-opacity duration-500 ${
          opening ? "opacity-0" : "opacity-100"
        }`}
      >
        <div className="container-editorial flex h-full flex-col justify-end pb-10 pt-[calc(4.5rem+1.25rem)] sm:pb-12 md:pt-12 lg:justify-center lg:py-10">
          <div ref={copyRef} className="pointer-events-auto flex flex-col items-center text-center lg:ml-auto lg:w-[min(44vw,520px)] lg:items-start lg:text-left">
            <p className="eyebrow">Diayu&apos;s Selected projects</p>
            <h2 id="gallery-cta-title" className="mt-2 font-display text-[1.65rem] leading-[1.1] text-foreground sm:mt-3 sm:text-[2.1rem] lg:mt-4 lg:text-display-sm">
              Open the doors to see <span className="text-lantern-gradient italic">what I&apos;ve built.</span>
            </h2>
            <p className="mt-2.5 max-w-prose text-[11px] leading-relaxed text-muted-foreground sm:mt-3.5 sm:text-sm lg:mt-5 lg:text-base">
              <span className="lg:hidden">
                Walk a 3D corridor where each project hangs on the wall, or switch to the 2D grid anytime.
              </span>
              <span className="hidden lg:inline">
                Walk through the 3D corridor where each project hangs on the wall with its notes across
                from it, or switch to the 2D wall view if you just want to scan everything at once.
              </span>
            </p>

            <dl className="mt-4 flex flex-wrap items-start justify-center gap-x-6 gap-y-2.5 sm:mt-6 sm:gap-x-10 sm:gap-y-4 lg:mt-8 lg:justify-start">
              <div>
                <dt className="eyebrow text-[10px] text-muted-foreground sm:text-eyebrow">On view</dt>
                <dd className="mt-0.5 font-display text-2xl text-foreground sm:mt-1 sm:text-3xl lg:text-4xl">
                  {String(projects.length).padStart(2, "0")}
                </dd>
              </div>
              <div className="min-w-0 lg:flex-1">
                <dt className="eyebrow text-[10px] text-muted-foreground sm:text-eyebrow">Wings</dt>
                <dd className="mt-1.5 flex flex-wrap justify-center gap-1.5 sm:mt-2 sm:gap-2 lg:justify-start">
                  {wings.map((w) => (
                    <span
                      key={w.id}
                      className="rounded-full border border-border bg-surface/65 px-2.5 py-0.5 text-[11px] text-foreground/85 backdrop-blur-sm sm:px-3 sm:py-1 sm:text-xs md:text-sm"
                    >
                      {w.id}
                    </span>
                  ))}
                </dd>
              </div>
            </dl>

            <div className="mt-5 flex w-full max-w-sm flex-col items-center gap-2.5 sm:mt-7 sm:w-auto sm:max-w-none sm:flex-row sm:flex-wrap sm:justify-center sm:gap-4 lg:mt-10 lg:justify-start lg:gap-5">
              <Link
                href="/projects"
                onClick={onLinkClick}
                onMouseEnter={() => setHovered(true)}
                onMouseLeave={() => setHovered(false)}
                className="group/btn inline-flex items-center justify-center gap-2.5 rounded-full bg-primary px-6 py-3 text-sm font-medium text-primary-foreground shadow-lantern transition-transform duration-300 ease-out-soft hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:px-7 sm:py-3.5 sm:text-base"
              >
                <DoorOpen className="size-4" aria-hidden />
                {opening ? "Stepping inside…" : "Open the doors"}
                <ArrowRight className="size-4 transition-transform duration-300 group-hover/btn:translate-x-1" aria-hidden />
              </Link>
              <span className="text-center font-mono text-[11px] text-muted-foreground sm:text-left sm:text-xs">
                <span className="lg:hidden">Or tap the 3D doors above</span>
                <span className="hidden lg:inline">Or click the 3D doors directly</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
