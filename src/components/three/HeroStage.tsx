"use client";

import { useEffect, useRef, useState } from "react";
import SceneCanvas from "./SceneCanvas";
import HeroScene from "./HeroScene";
import { useMediaQuery, usePrefersReducedMotion } from "@/hooks/useMediaQuery";

export interface HeroStageProps {
  className?: string;
  modelUrl?: string;
}

/**
 * Canvas + scene for the home hero. Loaded only on the client through
 * `HeroCanvas` in ./index.tsx (next/dynamic, ssr: false).
 */
export default function HeroStage({ className, modelUrl }: HeroStageProps) {
  const wrapper = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(true);
  const isMobile = useMediaQuery("(max-width: 767px)");
  const reducedMotion = usePrefersReducedMotion();

  // Stop rendering entirely when the hero is scrolled away.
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
        camera={{ position: [0, 0.9, 6.6], fov: 34 }}
        gl={{ antialias: !isMobile, alpha: true, powerPreference: isMobile ? "low-power" : "high-performance" }}
        // Let vertical swipes over the canvas scroll the page on phones.
        style={{ touchAction: "pan-y" }}
      >
        <HeroScene modelUrl={modelUrl} reducedMotion={reducedMotion} quality={isMobile ? "low" : "high"} />
      </SceneCanvas>
    </div>
  );
}
