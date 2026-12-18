"use client";

import { useEffect, useRef, useState } from "react";
import SceneCanvas from "./SceneCanvas";
import StudioDesk, { type Insets } from "./StudioDesk";
import { CHAPTERS, type ChapterId, type DeskView } from "@/components/about/chapters";
import { useMediaQuery, usePrefersReducedMotion } from "@/hooks/useMediaQuery";

export interface DeskStageProps {
  className?: string;
  view: DeskView;
  /** Open chapter, or null when only the desk is shown. */
  active: ChapterId | null;
  onSelect: (id: ChapterId) => void;
  /** Space covered by HTML overlays, so shots are framed in the free area. */
  insets?: Insets;
}

/**
 * Canvas + StudioDesk scene for the About page, plus the numbered DOM pins that
 * the scene positions over each object. Loaded only on the client through
 * `DeskCanvas` in ./index.tsx (next/dynamic, ssr: false).
 */
export default function DeskStage({ className, view, active, onSelect, insets }: DeskStageProps) {
  const wrapper = useRef<HTMLDivElement>(null);
  const pinRefs = useRef<Partial<Record<ChapterId, HTMLElement | null>>>({});
  const [onScreen, setOnScreen] = useState(true);
  const isMobile = useMediaQuery("(max-width: 767px)");
  const reducedMotion = usePrefersReducedMotion();

  // Stop rendering when the desk is scrolled out of view.
  useEffect(() => {
    const el = wrapper.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { rootMargin: "64px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrapper} className={className}>
      <SceneCanvas
        frameloop={onScreen ? "always" : "never"}
        shadows={false}
        dpr={isMobile ? [1, 1.5] : [1, 1.75]}
        camera={{ position: [6, 5, 9], fov: 35 }}
        gl={{ antialias: !isMobile, alpha: true, powerPreference: isMobile ? "low-power" : "high-performance" }}
        style={{ touchAction: "pan-y" }}
      >
        <StudioDesk view={view} active={active} onSelect={onSelect} reducedMotion={reducedMotion} pinRefs={pinRefs} insets={insets} />
      </SceneCanvas>

      {/* Numbered pins: positioned every frame by <PinProjector> inside the scene. */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {CHAPTERS.map((c) => {
          const selected = c.id === active;
          return (
            <button
              key={c.id}
              ref={(el) => {
                pinRefs.current[c.id] = el;
              }}
              type="button"
              // The numbered list is the keyboard path; pins are a pointer shortcut.
              tabIndex={-1}
              aria-label={`${c.number}. ${c.title}`}
              onClick={() => onSelect(c.id)}
              style={{ opacity: 0 }}
              className={`group absolute left-0 top-0 flex items-center gap-2 whitespace-nowrap rounded-full border py-1 pl-1 font-mono text-xs shadow-soft backdrop-blur-md transition-[opacity,background-color,border-color,color,padding] duration-300 ease-out-soft will-change-transform ${
                selected
                  ? `z-10 border-lantern bg-lantern text-primary-foreground ${isMobile ? "pr-1" : "pr-3"}`
                  : "border-cream/20 bg-charcoal/75 pr-1 text-cream hover:border-lantern/70 hover:pr-3"
              }`}
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold ${
                  selected ? "bg-primary-foreground/15" : "bg-cream/10"
                }`}
              >
                {c.number}
              </span>
              {!isMobile && (
                <span
                  className={`overflow-hidden transition-[max-width,opacity] duration-300 ease-out-soft ${
                    selected ? "max-w-40 opacity-100" : "max-w-0 opacity-0 group-hover:max-w-40 group-hover:opacity-100"
                  }`}
                >
                  {c.title}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
