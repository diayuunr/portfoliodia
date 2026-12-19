"use client";

import Image from "next/image";
import { useRef, type PointerEvent } from "react";
import type { Project } from "@/data/portfolio";
import { projectSummary, projectYear } from "./gallery";

type Props = {
  project: Project;
  index: number;
  tilt: boolean;
  onOpen: (project: Project) => void;
  onFocusExhibit?: (el: HTMLElement) => void;
};

/**
 * One framed piece on the gallery wall: thin frame, paper mat, a spotlight that
 * follows the pointer, a gentle 3D tilt, and the curatorial caption below.
 */
export default function Exhibit({ project, index, tilt, onOpen, onFocusExhibit }: Props) {
  const frameRef = useRef<HTMLDivElement>(null);

  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const el = frameRef.current;
    if (!el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--spot-x", `${x * 100}%`);
    el.style.setProperty("--spot-y", `${y * 100}%`);
    if (tilt) {
      el.style.setProperty("--tilt-x", `${(0.5 - y) * 6}deg`);
      el.style.setProperty("--tilt-y", `${(x - 0.5) * 8}deg`);
    }
  };
  const leave = () => {
    const el = frameRef.current;
    if (!el) return;
    el.style.setProperty("--tilt-x", "0deg");
    el.style.setProperty("--tilt-y", "0deg");
  };

  const number = String(index + 1).padStart(2, "0");

  return (
    <article className="exhibit group relative w-full shrink-0 lg:w-[var(--exhibit-w)]" data-exhibit>
      {/* Gallery light: a soft cone from above that brightens on hover. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-16 left-1/2 h-40 w-3/4 -translate-x-1/2 rounded-full bg-lantern-radial opacity-40 blur-2xl transition-opacity duration-500 group-hover:opacity-90"
      />

      <button
        type="button"
        onClick={() => onOpen(project)}
        onPointerMove={move}
        onPointerLeave={leave}
        onFocus={(e) => onFocusExhibit?.(e.currentTarget.closest("[data-exhibit]") as HTMLElement)}
        aria-haspopup="dialog"
        aria-label={`View details for ${project.title}`}
        className="block w-full rounded-sm text-left outline-none [perspective:1200px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
      >
        <div
          ref={frameRef}
          className="exhibit-frame relative rounded-[3px] border border-foreground/25 bg-charcoal p-[6px] shadow-lifted [transform:rotateX(var(--tilt-x,0deg))_rotateY(var(--tilt-y,0deg))] transition-[transform,translate,box-shadow] duration-500 ease-out-soft group-hover:-translate-y-2 group-hover:shadow-lantern"
        >
          {/* Mat */}
          <div className="relative bg-parchment p-3 sm:p-4">
            <div className="relative aspect-[16/10] overflow-hidden bg-[#0a110e] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.12)]">
              <Image
                src={project.image.src}
                alt={project.image.alt}
                fill
                sizes="(min-width: 1024px) 60vw, 100vw"
                priority={index < 2}
                draggable={false}
                className={`${
                  project.image.fit === "contain" ? "object-contain" : "object-cover object-top"
                } transition-transform duration-700 ease-out-soft group-hover:scale-[1.03]`}
              />
              {/* Pointer spotlight */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-0 mix-blend-soft-light transition-opacity duration-300 group-hover:opacity-100"
                style={{
                  background:
                    "radial-gradient(circle at var(--spot-x, 50%) var(--spot-y, 30%), rgba(255,236,200,0.55), transparent 55%)",
                }}
              />
            </div>
          </div>
          {project.status && (
            <span className="absolute right-4 top-4 rounded-full bg-lantern px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-primary-foreground shadow-soft">
              {project.status}
            </span>
          )}
        </div>
      </button>

      {/* Wall label */}
      <div className="mt-6 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 lg:mt-5">
        <span className="font-mono text-xs text-lantern">No.{number}</span>
        <div>
          <h2 className="font-display text-2xl leading-tight text-foreground lg:text-[1.65rem]">{project.title}</h2>
          <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
            {project.category} <span aria-hidden>·</span> {projectYear(project)}
          </p>
          <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted-foreground lg:line-clamp-2 lg:[@media(max-height:820px)]:hidden">
            {projectSummary(project)}
          </p>
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Tech stack">
            {project.tech.map((t) => (
              <li
                key={t}
                className="rounded-full border border-border px-2.5 py-0.5 font-mono text-[11px] text-foreground/80"
              >
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </article>
  );
}
