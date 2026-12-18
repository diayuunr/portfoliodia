"use client";

import { useEffect, useRef, useState } from "react";
import { useMediaQuery, usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import GalleryDoorsScene from "./GalleryDoorsScene";
import SceneCanvas from "./SceneCanvas";

export interface DoorsStageProps {
  className?: string;
  hovered: boolean;
  opening: boolean;
  onHoverChange: (hovered: boolean) => void;
  onEnter: () => void;
}

/**
 * Full-screen R3F canvas wrapper for the home Gallery CTA 3D grand doors diorama,
 * matching DeskStage's lazy-pause lifecycle and responsive DPR settings.
 */
export default function DoorsStage({ className, hovered, opening, onHoverChange, onEnter }: DoorsStageProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(true);
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const isMobile = useMediaQuery("(max-width: 767px)");
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { rootMargin: "96px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={wrapperRef} className={className}>
      <SceneCanvas
        frameloop={onScreen ? "always" : "never"}
        shadows={false}
        dpr={isMobile ? [1, 1.5] : [1, 1.75]}
        camera={{ position: [isDesktop ? 1.45 : 0, 0.35, isDesktop ? 7.2 : 8.8], fov: 38 }}
        gl={{ antialias: !isMobile, alpha: true, powerPreference: isMobile ? "low-power" : "high-performance" }}
        style={{ touchAction: "pan-y" }}
      >
        <GalleryDoorsScene
          hovered={hovered}
          opening={opening}
          isDesktop={isDesktop}
          reducedMotion={reducedMotion}
          quality={isMobile ? "low" : "high"}
          onHoverChange={onHoverChange}
          onEnter={onEnter}
        />
      </SceneCanvas>
    </div>
  );
}
