"use client";

import Image from "next/image";
import { Camera } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { useState } from "react";
import { profile } from "@/data/portfolio";

interface PolaroidPhoto {
  id: string;
  src: string;
  alt: string;
  caption: string;
  frameCode: string;
  filmStamp: string;
  tapeClass: string;
  objectPosition: string;
}

const PHOTOS: readonly PolaroidPhoto[] = [
  {
    id: "studio",
    src: "/images/hero/diayu-portrait-black.jpg",
    alt: `Portrait of ${profile.shortName} wearing a black hijab and rounded glasses`,
    caption: "Studio Portrait",
    frameCode: "01 / 02",
    filmStamp: "35MM · 01A",
    tapeClass: "-top-3 left-1/2 -translate-x-1/2 -rotate-3",
    objectPosition: "object-[50%_22%]",
  },
  {
    id: "himakom",
    src: "/images/hero/diayu-portrait-pdh.jpg",
    alt: `Portrait of ${profile.shortName} wearing the Computer Science UGM uniform`,
    caption: "Computer Science UGM",
    frameCode: "02 / 02",
    filmStamp: "35MM · 02A",
    tapeClass: "-top-3 left-[44%] -translate-x-1/2 rotate-4",
    objectPosition: "object-[50%_20%]",
  },
];

/**
 * Interactive vintage Polaroid / 35mm film photo stack for the Home Hero.
 * Styled to match the warm lantern-lit studio aesthetic of AboutSection:
 * parchment-cream Polaroid borders, translucent masking tape, subtle film grain,
 * warm vignette, and spring-animated click/tap-to-flip stacking.
 */
export default function HeroPolaroids() {
  const [frontIndex, setFrontIndex] = useState(0);
  const reduceMotion = useReducedMotion();

  const selectPhoto = (index: number) => {
    setFrontIndex((current) => (current === index ? (index + 1) % PHOTOS.length : index));
  };

  return (
    <div className="relative flex w-full flex-col items-center">
      {/* Subtle 35mm film strip exposure header */}
      <div
        aria-hidden
        className="mb-2 flex items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground/75 md:mb-3 md:gap-3 lg:mb-4"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-lantern shadow-[0_0_8px_var(--lantern)]" />
        <span>ISO 400</span>
        <span className="h-px w-6 bg-border" />
        <span>{PHOTOS[frontIndex].frameCode}</span>
      </div>

      {/* Overlapping Polaroid stack */}
      <div className="relative flex h-[275px] w-full max-w-[270px] items-center justify-center sm:h-[340px] sm:max-w-[330px] md:h-[410px] md:max-w-[340px] lg:h-[490px] lg:max-w-[460px]">
        {PHOTOS.map((photo, index) => {
          const isFront = index === frontIndex;
          const xOffset = isFront ? 18 : -22;
          const yOffset = isFront ? 12 : -14;
          const rotate = isFront ? 4.5 : -7.5;

          return (
            <motion.button
              key={photo.id}
              type="button"
              onClick={() => selectPhoto(index)}
              aria-label={
                isFront
                  ? `${photo.caption} (currently in front). Click to show the next photo.`
                  : `Bring ${photo.caption} Polaroid to the front.`
              }
              aria-pressed={isFront}
              initial={false}
              animate={{
                x: xOffset,
                y: yOffset,
                rotate,
                scale: isFront ? 1 : 0.93,
                zIndex: isFront ? 20 : 10,
              }}
              whileHover={
                reduceMotion
                  ? undefined
                  : isFront
                    ? { y: yOffset - 6, rotate: rotate - 1, scale: 1.02 }
                    : { x: xOffset - 12, y: yOffset - 8, rotate: rotate - 2, scale: 0.96 }
              }
              whileTap={reduceMotion ? undefined : { scale: isFront ? 0.985 : 0.95 }}
              transition={
                reduceMotion
                  ? { duration: 0.01 }
                  : { type: "spring", stiffness: 260, damping: 24, mass: 0.9 }
              }
              className={`group absolute w-[176px] cursor-pointer rounded-[4px] border border-[#e3d7c3] bg-[#f4ede0] p-2 pb-8 text-left shadow-[0_26px_64px_-16px_rgba(0,0,0,0.68),0_4px_14px_rgba(0,0,0,0.32)] transition-[filter] duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lantern sm:w-[218px] sm:p-2.5 sm:pb-10 md:w-[230px] md:p-3 md:pb-11 lg:w-[295px] lg:p-3.5 lg:pb-12 ${
                isFront ? "brightness-100" : "brightness-[0.88] hover:brightness-95"
              }`}
            >
              {/* Translucent warm masking / washi tape strip */}
              <span
                aria-hidden
                className={`pointer-events-none absolute h-5 w-16 rounded-[1px] border border-[#d6c2a0]/45 bg-[#e6d5b8]/70 shadow-xs backdrop-blur-[1px] sm:h-6 sm:w-20 ${photo.tapeClass}`}
              />

              {/* Analog film photo well */}
              <div className="relative aspect-[4/4.35] w-full overflow-hidden rounded-[2px] bg-[#231e1b] ring-1 ring-black/12">
                <Image
                  src={photo.src}
                  alt={photo.alt}
                  fill
                  priority
                  sizes="(max-width: 640px) 176px, (max-width: 1024px) 230px, 295px"
                  className={`object-cover ${photo.objectPosition} contrast-[1.03] saturate-[0.94] sepia-[0.07] transition-transform duration-500 ease-out group-hover:scale-[1.03]`}
                />

                {/* Soft vintage vignette & warm lantern corner light-leak */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,transparent_52%,rgba(22,16,12,0.42)_100%)]"
                />
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 bg-linear-to-tr from-transparent via-transparent to-[#f0a94b]/16"
                />

                {/* Classic 35mm camera date/frame stamp */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute bottom-1.5 right-2 font-mono text-[8px] font-medium tracking-[0.16em] text-[#f5b665]/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] sm:bottom-2 sm:right-2.5 sm:text-[10px]"
                >
                  {photo.filmStamp}
                </span>
              </div>

              {/* Warm Polaroid bottom chin: caption + frame number */}
              <div className="mt-2 flex items-baseline justify-between gap-1.5 px-0.5 sm:mt-3 sm:gap-2">
                <span className="truncate font-display text-[12px] italic leading-none text-[#2a221c] sm:text-[15px] md:text-base">
                  {photo.caption}
                </span>
                <span className="shrink-0 font-mono text-[9px] tracking-[0.12em] text-[#7c6d5c] sm:text-[10px] sm:tracking-[0.14em]">
                  {photo.frameCode}
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Tactile interaction hint matching the studio glass pill style */}
      <button
        type="button"
        onClick={() => setFrontIndex((current) => (current + 1) % PHOTOS.length)}
        className="glass-warm mt-1.5 inline-flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] text-muted-foreground shadow-soft transition-colors hover:border-lantern/50 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-lantern sm:mt-2 sm:px-4 sm:py-2 sm:text-xs"
      >
        <Camera aria-hidden size={13} className="text-lantern sm:size-3.5" />
        <span className="hidden sm:inline">Click a polaroid to flip the stack</span>
        <span className="sm:hidden">Tap photo to switch</span>
      </button>
    </div>
  );
}
