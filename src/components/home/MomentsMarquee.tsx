"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, ChevronLeft, ChevronRight, MapPin, X } from "lucide-react";
import type { MomentPhoto } from "@/lib/cloudinary";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";

interface MomentsMarqueeProps {
  photos: MomentPhoto[];
  source: "cloudinary" | "fallback";
}

/**
 * Ensures a filmstrip row always has enough frames to fill wide viewports seamlessly
 * before doubling the track for infinite looping.
 *
 * @param items - Subset of photos assigned to one filmstrip row
 * @returns Array with at least 6 entries
 */
function ensureRowDensity(items: MomentPhoto[]): MomentPhoto[] {
  if (items.length === 0) return [];
  const filled: MomentPhoto[] = [...items];
  while (filled.length < 6) {
    filled.push(...items);
  }
  return filled;
}

/**
 * Single 35mm analog filmstrip frame displaying strictly the landscape photo
 * and its title underneath. Clicking opens the full story lightbox.
 */
function FilmFrame({
  photo,
  frameCode,
  onOpen,
  ariaHidden = false,
}: {
  photo: MomentPhoto;
  frameCode: string;
  onOpen: (photo: MomentPhoto) => void;
  ariaHidden?: boolean;
}) {
  return (
    <button
      type="button"
      tabIndex={ariaHidden ? -1 : 0}
      aria-hidden={ariaHidden || undefined}
      onClick={() => onOpen(photo)}
      aria-label={`Open photo story: ${photo.title}`}
      draggable={false}
      className="group relative flex w-[288px] shrink-0 cursor-pointer select-none flex-col px-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lantern sm:w-[344px] sm:px-3"
    >
      {/* Subtle analog edge exposure code */}
      <div className="mb-1.5 flex items-center justify-between px-0.5 font-mono text-[9px] uppercase tracking-[0.22em] text-lantern/45 transition-colors duration-300 group-hover:text-lantern/85">
        <span>{frameCode}</span>
        <span aria-hidden>{photo.year ? `▸ DIAYU ${photo.year}` : "▸ DIAYU"}</span>
      </div>

      {/* Landscape 35mm exposure window */}
      <div className="relative aspect-[3/2] w-full overflow-hidden rounded-[3px] bg-[#0c0a09] ring-1 ring-white/10 transition-[box-shadow,transform] duration-300 ease-out-soft group-hover:ring-lantern/60 group-hover:shadow-[0_0_26px_-6px_var(--lantern-glow)]">
        <Image
          src={photo.thumbUrl}
          alt={photo.title}
          fill
          draggable={false}
          sizes="(max-width: 640px) 288px, 344px"
          className="pointer-events-none object-cover transition-transform duration-500 ease-out-soft group-hover:scale-[1.04]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/25 via-transparent to-black/10 opacity-70 transition-opacity duration-300 group-hover:opacity-30"
        />
      </div>

      {/* Strictly the title beneath the film frame */}
      <div className="mt-2.5 px-0.5">
        <h3 className="truncate font-display text-[15px] italic tracking-[-0.01em] text-cream/90 transition-colors duration-200 group-hover:text-lantern sm:text-[17px]">
          {photo.title}
        </h3>
      </div>
    </button>
  );
}

/**
 * Interactive 35mm filmstrip marquee row that supports:
 * - Smooth automatic horizontal drift (`requestAnimationFrame`)
 * - Native touch swipe on mobile & trackpad horizontal scroll
 * - Mouse click-and-drag on desktop (with drag-vs-click threshold)
 * - Seamless infinite wrap-around in both directions
 */
function InteractiveFilmRow({
  items,
  frameNumberMap,
  direction,
  speedPxPerSec,
  paused,
  reducedMotion,
  onOpen,
}: {
  items: MomentPhoto[];
  frameNumberMap: Map<string, number>;
  direction: "left" | "right";
  speedPxPerSec: number;
  paused: boolean;
  reducedMotion: boolean;
  onOpen: (photo: MomentPhoto) => void;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const floatPosRef = useRef<number>(0);
  const isHoveredRef = useRef<boolean>(false);
  const isPointerDraggingRef = useRef<boolean>(false);
  const isTouchingRef = useRef<boolean>(false);
  const manualPauseUntilRef = useRef<number>(0);
  const dragStartXRef = useRef<number>(0);
  const dragStartScrollRef = useRef<number>(0);
  const didDragRef = useRef<boolean>(false);
  const [dragging, setDragging] = useState(false);

  // Initialize scroll position so right-moving strips start cleanly in the middle half.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const half = el.scrollWidth / 2;
    if (half > 0) {
      const initial = direction === "right" ? half : 0;
      el.scrollLeft = initial;
      floatPosRef.current = initial;
    }
  }, [direction, items.length]);

  // Continuous 60fps auto-drift + seamless infinite wrap-around.
  useEffect(() => {
    if (reducedMotion) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const el = scrollerRef.current;
      if (el) {
        const half = el.scrollWidth / 2;
        const canAutoScroll =
          half > 0 &&
          !paused &&
          !isHoveredRef.current &&
          !isPointerDraggingRef.current &&
          !isTouchingRef.current &&
          now >= manualPauseUntilRef.current;

        if (canAutoScroll) {
          const delta = speedPxPerSec * dt * (direction === "left" ? 1 : -1);
          let next = floatPosRef.current + delta;
          if (next >= half) next -= half;
          else if (next < 0) next += half;
          floatPosRef.current = next;
          el.scrollLeft = next;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [direction, speedPxPerSec, paused, reducedMotion]);

  /** Keep float accumulator synced and wrap infinitely during manual touch/trackpad scroll. */
  const handleScroll = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const half = el.scrollWidth / 2;
    if (half <= 0) return;

    let current = el.scrollLeft;
    if (current >= half) {
      current -= half;
      el.scrollLeft = current;
    } else if (current <= 0 && (isTouchingRef.current || isPointerDraggingRef.current)) {
      current += half;
      el.scrollLeft = current;
    }
    floatPosRef.current = current;
  }, []);

  /** Pause auto-scroll briefly when user scrolls horizontally with trackpad or wheel. */
  const handleWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaX) > 2) {
      manualPauseUntilRef.current = performance.now() + 900;
    }
  }, []);

  /** Desktop mouse click-and-drag support (touch devices use native browser swipe). */
  const handlePointerDown = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = scrollerRef.current;
    if (!el) return;
    isPointerDraggingRef.current = true;
    didDragRef.current = false;
    dragStartXRef.current = e.clientX;
    dragStartScrollRef.current = el.scrollLeft;
    setDragging(true);
  }, []);

  const handlePointerMove = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isPointerDraggingRef.current) return;
    const el = scrollerRef.current;
    if (!el) return;
    const dx = e.clientX - dragStartXRef.current;
    if (Math.abs(dx) > 6) {
      didDragRef.current = true;
    }
    const half = el.scrollWidth / 2;
    let next = dragStartScrollRef.current - dx;
    if (half > 0) {
      if (next >= half) {
        next -= half;
        dragStartScrollRef.current -= half;
      } else if (next < 0) {
        next += half;
        dragStartScrollRef.current += half;
      }
    }
    el.scrollLeft = next;
    floatPosRef.current = next;
  }, []);

  const endMouseDrag = useCallback(() => {
    if (!isPointerDraggingRef.current) return;
    isPointerDraggingRef.current = false;
    setDragging(false);
    manualPauseUntilRef.current = performance.now() + 650;
    window.setTimeout(() => {
      didDragRef.current = false;
    }, 0);
  }, []);

  const handleCardOpen = useCallback(
    (photo: MomentPhoto) => {
      if (didDragRef.current) return;
      onOpen(photo);
    },
    [onOpen],
  );

  return (
    <div
      ref={scrollerRef}
      onScroll={handleScroll}
      onWheel={handleWheel}
      onMouseEnter={() => {
        isHoveredRef.current = true;
      }}
      onMouseLeave={() => {
        isHoveredRef.current = false;
        endMouseDrag();
      }}
      onTouchStart={() => {
        isTouchingRef.current = true;
      }}
      onTouchEnd={() => {
        isTouchingRef.current = false;
        manualPauseUntilRef.current = performance.now() + 1100;
      }}
      onTouchCancel={() => {
        isTouchingRef.current = false;
        manualPauseUntilRef.current = performance.now() + 1100;
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endMouseDrag}
      onPointerCancel={endMouseDrag}
      className={`no-scrollbar overflow-x-auto ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
    >
      {/* Continuous dark 35mm celluloid filmstrip ribbon */}
      <div className="flex w-max flex-col border-y border-[#342c24] bg-[#110f0d] py-2 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.85)]">
        {/* Top sprocket perforation rail */}
        <div aria-hidden className="film-sprockets w-full" />

        {/* Film frames track (duplicated 2x for seamless infinite scrolling) */}
        <div className="flex items-stretch py-2.5 sm:py-3">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0 items-stretch divide-x divide-[#241e19]">
              {items.map((photo, idx) => {
                const frameNum = frameNumberMap.get(photo.id) ?? idx + 1;
                const frameCode = `${String(frameNum).padStart(2, "0")}A`;
                return (
                  <FilmFrame
                    key={`${direction}-${copy}-${photo.id}-${idx}`}
                    photo={photo}
                    frameCode={frameCode}
                    onOpen={handleCardOpen}
                    ariaHidden={copy === 1}
                  />
                );
              })}
            </div>
          ))}
        </div>

        {/* Bottom sprocket perforation rail */}
        <div aria-hidden className="film-sprockets w-full" />
      </div>
    </div>
  );
}

/**
 * Dual-row opposite-direction interactive 35mm filmstrip marquee with an
 * interactive Lightbox Story modal.
 */
export default function MomentsMarquee({ photos, source }: MomentsMarqueeProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selectedIndex = useMemo(
    () => (selectedId ? photos.findIndex((p) => p.id === selectedId) : -1),
    [photos, selectedId],
  );
  const selectedPhoto = selectedIndex >= 0 ? photos[selectedIndex] : null;

  // Split photos across two visually distinct film rolls.
  const { rowOne, rowTwo } = useMemo(() => {
    if (photos.length <= 3) {
      return {
        rowOne: ensureRowDensity(photos),
        rowTwo: ensureRowDensity([...photos].reverse()),
      };
    }
    const firstHalf = photos.filter((_, idx) => idx % 2 === 0);
    const secondHalf = photos.filter((_, idx) => idx % 2 === 1);
    return {
      rowOne: ensureRowDensity(firstHalf),
      rowTwo: ensureRowDensity(secondHalf),
    };
  }, [photos]);

  const frameNumberMap = useMemo(() => {
    const map = new Map<string, number>();
    photos.forEach((p, idx) => map.set(p.id, idx + 1));
    return map;
  }, [photos]);

  const openPhoto = useCallback((photo: MomentPhoto) => {
    setSelectedId(photo.id);
  }, []);

  const closeLightbox = useCallback(() => {
    setSelectedId(null);
  }, []);

  const showPrev = useCallback(() => {
    if (photos.length === 0 || selectedIndex < 0) return;
    const prevIdx = (selectedIndex - 1 + photos.length) % photos.length;
    setSelectedId(photos[prevIdx].id);
  }, [photos, selectedIndex]);

  const showNext = useCallback(() => {
    if (photos.length === 0 || selectedIndex < 0) return;
    const nextIdx = (selectedIndex + 1) % photos.length;
    setSelectedId(photos[nextIdx].id);
  }, [photos, selectedIndex]);

  // Keyboard navigation for the lightbox modal.
  useEffect(() => {
    if (!selectedPhoto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowLeft") showPrev();
      else if (e.key === "ArrowRight") showNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedPhoto, closeLightbox, showPrev, showNext]);

  const isPaused = Boolean(selectedPhoto);

  return (
    <>
      {/* Editorial Section Header */}
      <div className="container-editorial mb-10 flex flex-col gap-4 md:mb-14 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <p className="eyebrow flex items-center gap-2">
            <Camera aria-hidden size={13} />
            Moments on 35mm
          </p>
          <h2 id="moments-title" className="mt-2.5 text-display-sm text-foreground">
            Snapshots from <span className="text-lantern-gradient italic">life &amp; studio</span>
          </h2>
          <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
            Little moments between builds, campus days, and quiet corners. Drag or swipe any film
            strip freely, and click a frame to read the story behind it.
          </p>
        </div>

        <div className="flex items-center gap-2.5 font-mono text-[11px] text-muted-foreground/90">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface/70 px-3 py-1">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-lantern" />
            {String(photos.length).padStart(2, "0")} frames
          </span>
          {source === "cloudinary" && (
            <span className="rounded-full border border-lantern/30 bg-lantern/10 px-3 py-1 text-lantern">
              Live roll
            </span>
          )}
        </div>
      </div>

      {/* Full-bleed Dual-Row 35mm Filmstrip Stage */}
      <div className="relative overflow-hidden py-2">
        {/* Symmetric soft left & right fade masks */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-linear-to-r from-background to-transparent sm:w-24"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-linear-to-l from-background to-transparent sm:w-24"
        />

        <div className="flex flex-col gap-5 sm:gap-7">
          <InteractiveFilmRow
            items={rowOne}
            frameNumberMap={frameNumberMap}
            direction="left"
            speedPxPerSec={38}
            paused={isPaused}
            reducedMotion={reducedMotion}
            onOpen={openPhoto}
          />
          <InteractiveFilmRow
            items={rowTwo}
            frameNumberMap={frameNumberMap}
            direction="right"
            speedPxPerSec={34}
            paused={isPaused}
            reducedMotion={reducedMotion}
            onOpen={openPhoto}
          />
        </div>
      </div>

      {/* Interactive Lightbox Story Modal */}
      <AnimatePresence>
        {selectedPhoto && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="moment-lightbox-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={closeLightbox}
            className="fixed inset-0 z-overlay flex items-center justify-center bg-black/80 p-4 backdrop-blur-md sm:p-6"
          >
            <motion.div
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-lantern/25 bg-surface shadow-lifted"
            >
              {/* Top Lightbox Header */}
              <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
                <div className="flex items-center gap-2.5 font-mono text-xs text-muted-foreground">
                  <span className="text-lantern">
                    {String(selectedIndex + 1).padStart(2, "0")} / {String(photos.length).padStart(2, "0")}
                  </span>
                  {selectedPhoto.meta && (
                    <>
                      <span aria-hidden>·</span>
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin aria-hidden size={12} className="text-lantern/80" />
                        {selectedPhoto.meta}
                      </span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={closeLightbox}
                  aria-label="Close photo story"
                  className="grid size-8 cursor-pointer place-items-center rounded-full border border-border bg-surface-raised text-foreground transition-colors hover:border-lantern/60 hover:text-lantern"
                >
                  <X size={16} aria-hidden />
                </button>
              </div>

              {/* Full Photo Viewport */}
              <div className="relative flex min-h-[260px] flex-1 items-center justify-center bg-surface-sunken sm:min-h-[380px]">
                <div className="relative h-[46dvh] w-full sm:h-[54dvh]">
                  <Image
                    src={selectedPhoto.fullUrl}
                    alt={selectedPhoto.title}
                    fill
                    sizes="(max-width: 768px) 100vw, 768px"
                    className="object-contain p-2 sm:p-4"
                    priority
                  />
                </div>

                {photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={showPrev}
                      aria-label="Previous photo"
                      className="absolute left-3 top-1/2 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-white/15 bg-black/60 text-cream backdrop-blur-sm transition-colors hover:border-lantern/60 hover:text-lantern"
                    >
                      <ChevronLeft size={20} aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={showNext}
                      aria-label="Next photo"
                      className="absolute right-3 top-1/2 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-white/15 bg-black/60 text-cream backdrop-blur-sm transition-colors hover:border-lantern/60 hover:text-lantern"
                    >
                      <ChevronRight size={20} aria-hidden />
                    </button>
                  </>
                )}
              </div>

              {/* Photo Story Footer */}
              <div className="border-t border-border bg-surface px-5 py-4 sm:px-6 sm:py-5">
                <h3 id="moment-lightbox-title" className="font-display text-xl text-foreground sm:text-2xl">
                  {selectedPhoto.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground sm:text-base">
                  {selectedPhoto.description}
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
