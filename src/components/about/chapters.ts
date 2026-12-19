/**
 * The four "chapters" of the About page and the desk object each one lives on.
 * Plain data (no React, no three.js) so both the HTML UI and the 3D scene can import it.
 */
import { achievements, projects, skills } from "@/data/portfolio";

export type ChapterId = "about" | "tech-stack" | "design" | "experience";
export type DeskObjectId = "mug" | "laptop" | "tablet" | "shelf";
/** What the camera frames: one chapter's object, or the whole desk. */
export type DeskView = ChapterId | "overview";

export interface Chapter {
  id: ChapterId;
  number: string;
  title: string;
  /** One-line teaser shown in the navigation list. */
  teaser: string;
  object: DeskObjectId;
  /** Plain-language name of the object, used in hints and aria labels. */
  objectLabel: string;
}

export const CHAPTERS: readonly Chapter[] = [
  { id: "about", number: "01", title: "About Me", teaser: "Who I am and what I value", object: "mug", objectLabel: "coffee mug and photo" },
  { id: "tech-stack", number: "02", title: "Tech Stack", teaser: "Languages, frameworks and tools", object: "laptop", objectLabel: "laptop" },
  { id: "design", number: "03", title: "Design & Visuals", teaser: "Figma, Canva and competition work", object: "tablet", objectLabel: "drawing tablet" },
  { id: "experience", number: "04", title: "Experience", teaser: "Organizations, leadership and volunteering", object: "shelf", objectLabel: "bookshelf" },
];

export const isChapterId = (value: string): value is ChapterId => CHAPTERS.some((c) => c.id === value);
export const getChapter = (id: ChapterId): Chapter => CHAPTERS.find((c) => c.id === id)!;

/* ---------------- Derived content ---------------- */

/** Design tools as listed in the original "Tools" skill group. */
const DESIGN_TOOL_NAMES = ["Figma", "Canva"] as const;

export const designTools: readonly string[] = skills
  .flatMap((c) => c.skills)
  .filter((s) => (DESIGN_TOOL_NAMES as readonly string[]).includes(s));

/** Infographic and visual design competition results. */
export const designWins = achievements.filter((a) => a.kind === "competition");

/** Coding & software development competition results (e.g. Vibe Code). */
export const techWins = achievements.filter((a) => a.kind === "tech-competition");

/** Awards that are not competition placements (scholarship, best volunteer). */
export const awards = achievements.filter((a) => a.kind === "award");

/** How many projects used each technology, most used first. */
export const techInProjects: ReadonlyArray<{ tech: string; count: number }> = (() => {
  const counts = new Map<string, number>();
  for (const p of projects) for (const t of p.tech) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()]
    .map(([tech, count]) => ({ tech, count }))
    .sort((a, b) => b.count - a.count || a.tech.localeCompare(b.tech));
})();
