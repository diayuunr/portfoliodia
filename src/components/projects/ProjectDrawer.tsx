"use client";

import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Lightbulb, Sparkles, X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Project } from "@/data/portfolio";
import { projectYear } from "./gallery";

type Props = {
  project: Project | null;
  onClose: () => void;
  reducedMotion: boolean;
};

function GitHubMark() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className="size-4 fill-current">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Accessible slide-over with the full exhibit notes. */
export default function ProjectDrawer({ project, onClose, reducedMotion }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Focus, Escape, focus trap, scroll lock; focus goes back to the exhibit on close.
  useEffect(() => {
    if (!project) return;
    const opener = document.activeElement as HTMLElement | null;
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      html.style.overflow = prevOverflow;
      opener?.focus({ preventScroll: true });
    };
  }, [project, onClose]);

  const slide = reducedMotion ? { opacity: 0 } : { x: "100%" };

  return (
    <AnimatePresence>
      {project && (
        <div className="fixed inset-0 z-overlay" key="drawer">
          <motion.div
            className="absolute inset-0 bg-ink/60 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            aria-hidden
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-title"
            className="absolute inset-y-0 right-0 flex w-full max-w-[560px] flex-col border-l border-border bg-surface shadow-lifted"
            initial={slide}
            animate={{ x: 0, opacity: 1 }}
            exit={slide}
            transition={{ duration: reducedMotion ? 0.15 : 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <header className="flex items-center justify-between gap-4 border-b border-border px-6 py-4">
              <p className="eyebrow">
                {project.category} · {projectYear(project)}
              </p>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm text-foreground transition-colors hover:border-lantern hover:text-lantern focus-visible:outline-2 focus-visible:outline-ring"
              >
                Close <X className="size-4" aria-hidden />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto overscroll-contain px-6 pb-10 pt-6">
              <div className="rounded-[3px] border border-foreground/20 bg-charcoal p-[5px]">
                <div className="relative aspect-[16/10] overflow-hidden bg-[#0a110e]">
                  <Image
                    src={project.image.src}
                    alt={project.image.alt}
                    fill
                    sizes="(min-width: 640px) 512px, 100vw"
                    className={project.image.fit === "contain" ? "object-contain" : "object-cover object-top"}
                  />
                </div>
              </div>

              <h2 id="drawer-title" className="mt-6 font-display text-2xl leading-tight text-foreground sm:text-3xl">
                {project.title}
              </h2>
              <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">Role</dt>
                  <dd className="text-foreground">{project.role}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="text-muted-foreground">When</dt>
                  <dd className="text-foreground">{project.duration}</dd>
                </div>
                {project.status && (
                  <div className="flex gap-2">
                    <dt className="text-muted-foreground">Status</dt>
                    <dd className="text-lantern">{project.status}</dd>
                  </div>
                )}
              </dl>

              <p className="mt-5 leading-relaxed text-foreground/85">{project.description}</p>

              {project.metrics && project.metrics.length > 0 && (
                <section aria-label="Impact and highlights" className="mt-6">
                  <h3 className="eyebrow flex items-center gap-1.5">
                    <Sparkles aria-hidden className="size-3.5 text-lantern" />
                    Impact &amp; Highlights
                  </h3>
                  <dl className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {project.metrics.map((metric) => (
                      <div
                        key={`${metric.value}-${metric.label}`}
                        className="rounded-xl border border-lantern/20 bg-surface-raised/80 px-3.5 py-3 shadow-soft"
                      >
                        <dt className="font-display text-lg leading-tight text-lantern sm:text-xl">
                          {metric.value}
                        </dt>
                        <dd className="mt-1 text-xs leading-snug text-muted-foreground">
                          {metric.label}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}

              {project.features && project.features.length > 0 && (
                <section className="mt-8">
                  <h3 className="eyebrow">Key features</h3>
                  <ul className="mt-3 space-y-2">
                    {project.features.map((f) => (
                      <li key={f} className="flex gap-3 text-sm leading-relaxed text-foreground/85">
                        <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-lantern" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {project.learnings && project.learnings.length > 0 && (
                <section className="mt-8 rounded-xl border border-border bg-surface-sunken/70 p-4 sm:p-5">
                  <h3 className="eyebrow flex items-center gap-1.5">
                    <Lightbulb aria-hidden className="size-3.5 text-lantern" />
                    What I Learned
                  </h3>
                  <ul className="mt-3 space-y-2.5">
                    {project.learnings.map((item) => (
                      <li key={item} className="flex gap-3 text-sm leading-relaxed text-foreground/85">
                        <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-ember" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section className="mt-8">
                <h3 className="eyebrow">Tech stack</h3>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {project.tech.map((t) => (
                    <li key={t} className="rounded-full border border-border bg-surface-raised px-3 py-1 font-mono text-xs text-foreground/85">
                      {t}
                    </li>
                  ))}
                </ul>
              </section>

              {project.gallery && project.gallery.length > 0 && (
                <section className="mt-8">
                  <h3 className="eyebrow">More views</h3>
                  <div className="mt-3 grid gap-3">
                    {project.gallery.map((img) => (
                      <div key={img.src} className="relative aspect-[16/10] overflow-hidden rounded-sm border border-border bg-[#0a110e]">
                        <Image
                          src={img.src}
                          alt={img.alt}
                          fill
                          sizes="(min-width: 640px) 512px, 100vw"
                          className={img.fit === "contain" ? "object-contain p-1" : "object-cover object-top"}
                        />
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>

            {(project.liveUrl || project.codeUrl) && (
              <footer className="flex flex-wrap gap-3 border-t border-border px-6 py-4">
                {project.liveUrl && (
                  <a
                    href={project.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    Live Demo <ArrowUpRight className="size-4" aria-hidden />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                )}
                {project.codeUrl && (
                  <a
                    href={project.codeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-lantern hover:text-lantern focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <GitHubMark /> GitHub
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                )}
              </footer>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
