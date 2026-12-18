"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, DoorOpen } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { DoorsCanvas } from "@/components/three";
import { FILTERS } from "@/components/projects/gallery";
import { projects } from "@/data/portfolio";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";

const wings = FILTERS.filter((f) => f.id !== "All");

/**
 * Home-page "Gallery" CTA section styled to match AboutSection:
 * the interactive 3D grand double doors diorama fills the full viewport as the
 * background, blended softly into the studio theme with floating editorial copy
 * and synchronized hover-ajar / click-to-open entry into /projects.
 */
export default function GalleryCta() {
  const router = useRouter();
  const reducedMotion = usePrefersReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);

  const [near, setNear] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [opening, setOpening] = useState(false);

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
      className="relative isolate h-[100svh] min-h-[640px] scroll-mt-0 overflow-hidden"
    >
      {/* ---------- Full-screen 3D Grand Double Doors background ---------- */}
      <div className="absolute inset-0">
        {near && (
          <DoorsCanvas
            className="absolute inset-0"
            hovered={hovered}
            opening={opening}
            onHoverChange={setHovered}
            onEnter={triggerEnter}
          />
        )}
      </div>

      {/* Soft studio fades blending the 3D entrance seamlessly into neighbouring sections */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1/4 bg-linear-to-b from-background to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-background via-background/75 to-transparent lg:h-1/4 lg:via-transparent" />
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-y-0 right-0 hidden w-3/5 bg-linear-to-l from-background/95 via-background/75 to-transparent transition-opacity duration-500 lg:block ${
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
        <div className="container-editorial flex h-full flex-col justify-end pb-10 pt-[calc(4.5rem+1.5rem)] lg:justify-center lg:pb-0">
          <div className="pointer-events-auto lg:ml-auto lg:w-[min(44vw,520px)]">
            <p className="eyebrow">Next stop · The gallery</p>
            <h2 id="gallery-cta-title" className="mt-3 font-display text-display-sm text-foreground lg:mt-4 lg:text-display-md">
              Behind these doors, <span className="text-lantern-gradient italic">the work is on display.</span>
            </h2>
            <p className="mt-4 max-w-prose text-sm leading-relaxed text-muted-foreground sm:text-base lg:mt-5 lg:text-lg">
              Step through the grand doors and walk a sunlit corridor where every project hangs as a framed piece.
              Look left and right, stop at whatever catches your eye, and click a frame to read its story.
            </p>

            <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4 lg:mt-8">
              <div>
                <dt className="eyebrow text-muted-foreground">On view</dt>
                <dd className="mt-1 font-display text-3xl text-foreground lg:text-4xl">
                  {String(projects.length).padStart(2, "0")}
                </dd>
              </div>
              <div>
                <dt className="eyebrow text-muted-foreground">Wings</dt>
                <dd className="mt-2 flex flex-wrap gap-2">
                  {wings.map((w) => (
                    <span
                      key={w.id}
                      className="rounded-full border border-border bg-surface/65 px-3 py-1 text-xs text-foreground/85 backdrop-blur-sm sm:text-sm"
                    >
                      {w.id}
                    </span>
                  ))}
                </dd>
              </div>
            </dl>

            <div className="mt-7 flex flex-wrap items-center gap-4 lg:mt-10 lg:gap-5">
              <Link
                href="/projects"
                onClick={onLinkClick}
                onMouseEnter={() => setHovered(true)}
                onMouseLeave={() => setHovered(false)}
                className="group/btn inline-flex items-center gap-2.5 rounded-full bg-primary px-7 py-3.5 text-sm font-medium text-primary-foreground shadow-lantern transition-transform duration-300 ease-out-soft hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:text-base"
              >
                <DoorOpen className="size-4" aria-hidden />
                {opening ? "Stepping inside…" : "Open the doors"}
                <ArrowRight className="size-4 transition-transform duration-300 group-hover/btn:translate-x-1" aria-hidden />
              </Link>
              <span className="font-mono text-xs text-muted-foreground">
                Or click the 3D doors directly
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
