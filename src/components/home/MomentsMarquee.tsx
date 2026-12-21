"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, ChevronLeft, ChevronRight, MapPin, X } from "lucide-react";
import type { MomentPhoto } from "@/lib/cloudinary";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";

interface MomentsMarqueeProps {
  photos: MomentPhoto[];
  source: "cloudinary" | "fallback";
}

/** Gentle alternating Polaroid tilts so the marquee feels tactile and organic. */
const CARD_TILTS = ["-rotate-[2deg]", "rotate-[1.4deg]", "-rotate-[1.1deg]", "rotate-[1.8deg]"] as const;

/**
 * Ensures a marquee row always has enough cards to fill wide viewports seamlessly
 * before doubling the track for infinite CSS looping.
 *
 * @param items - Subset of photos assigned to one marquee row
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
 * Aesthetic white landscape Polaroid frame displaying strictly the photo and
 * its title on the bottom chin. Clicking opens the full story lightbox.
 */
function MomentCard({
  photo,
  tiltClass,
  onOpen,
  ariaHidden = false,
}: {
  photo: MomentPhoto;
  tiltClass: string;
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
      className={`group relative flex w-[280px] shrink-0 cursor-pointer flex-col rounded-md border border-black/10 bg-[#faf6ee] p-2.5 pb-4 text-center shadow-[0_14px_34px_-12px_rgba(0,0,0,0.65),0_2px_6px_rgba(0,0,0,0.28)] transition-[transform,box-shadow] duration-300 ease-out-soft hover:z-10 hover:-translate-y-2.5 hover:scale-[1.02] hover:rotate-0 hover:shadow-[0_22px_44px_-14px_rgba(0,0,0,0.75),0_0_0_1px_var(--lantern-ring)] focus-visible:z-10 focus-visible:rotate-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lantern sm:w-[324px] sm:p-3 sm:pb-5 ${tiltClass}`}
    >
      {/* Subtle paper-grain sheen */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-md bg-linear-to-br from-white/55 via-transparent to-[#e8dcc8]/35"
      />

      {/* Landscape photo print */}
      <div className="relative aspect-[3/2] w-full overflow-hidden rounded-[3px] bg-[#1e1a17] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.1)]">
        <Image
          src={photo.thumbUrl}
          alt={photo.title}
          fill
          sizes="(max-width: 640px) 280px, 324px"
          className="object-cover transition-transform duration-500 ease-out-soft group-hover:scale-[1.04]"
        />
      </div>

      {/* Classic white Polaroid bottom chin: strictly the title */}
      <div className="relative mt-3 px-2 sm:mt-3.5">
        <h3 className="truncate font-display text-[15px] italic tracking-[-0.01em] text-[#241f1a] sm:text-[17px]">
          {photo.title}
        </h3>
      </div>
    </button>
  );
}

/**
 * Dual-row opposite-direction photo marquee with Polaroid studio cards and an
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

  // Split photos across two visually distinct rows (if <= 3 photos, both rows show all photos offset).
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
            Moments in frames
          </p>
          <h2 id="moments-title" className="mt-2.5 text-display-sm text-foreground">
            Snapshots from <span className="text-lantern-gradient italic">life &amp; studio</span>
          </h2>
          <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
            Little moments between builds, campus days, and quiet corners. Hover any strip to pause,
            or click a frame to read the story behind it.
          </p>
        </div>

        <div className="flex items-center gap-2.5 font-mono text-[11px] text-muted-foreground/90">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface/70 px-3 py-1">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-lantern" />
            {String(photos.length).padStart(2, "0")} frames
          </span>
          {source === "cloudinary" && (
            <span className="rounded-full border border-lantern/30 bg-lantern/10 px-3 py-1 text-lantern">
              Live album
            </span>
          )}
        </div>
      </div>

      {/* Dual-Row Marquee Stage (left-padded on md+ so it starts cleanly beside the left vertical navbar) */}
      <div className="relative overflow-hidden py-3 md:pl-[10.75rem]">
        {/* Soft left & right fade masks */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-linear-to-r from-background to-transparent sm:w-20 md:left-[10.75rem]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-linear-to-l from-background to-transparent sm:w-24"
        />

        {reducedMotion ? (
          /* Accessible horizontal scroll strip when the user prefers reduced motion */
          <div className="flex gap-6 overflow-x-auto px-6 pb-4 pt-2">
            {photos.map((photo) => (
              <MomentCard
                key={photo.id}
                photo={photo}
                tiltClass="rotate-0"
                onOpen={openPhoto}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-7 sm:gap-9">
            {/* Row 1: Flows Left */}
            <div className="moments-marquee-row overflow-hidden py-3">
              <div
                className="moments-marquee-track moments-marquee-left flex w-max gap-6 sm:gap-8"
                style={{ animationPlayState: isPaused ? "paused" : undefined }}
              >
                {[0, 1].map((copy) => (
                  <div key={copy} className="flex shrink-0 items-center gap-6 sm:gap-8">
                    {rowOne.map((photo, idx) => (
                      <MomentCard
                        key={`r1-${copy}-${photo.id}-${idx}`}
                        photo={photo}
                        tiltClass={CARD_TILTS[idx % CARD_TILTS.length]}
                        onOpen={openPhoto}
                        ariaHidden={copy === 1}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>

            {/* Row 2: Flows Right */}
            <div className="moments-marquee-row overflow-hidden py-3">
              <div
                className="moments-marquee-track moments-marquee-right flex w-max gap-6 sm:gap-8"
                style={{ animationPlayState: isPaused ? "paused" : undefined }}
              >
                {[0, 1].map((copy) => (
                  <div key={copy} className="flex shrink-0 items-center gap-6 sm:gap-8">
                    {rowTwo.map((photo, idx) => (
                      <MomentCard
                        key={`r2-${copy}-${photo.id}-${idx}`}
                        photo={photo}
                        tiltClass={CARD_TILTS[(idx + 2) % CARD_TILTS.length]}
                        onOpen={openPhoto}
                        ariaHidden={copy === 1}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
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
