import { contact, profile, projects, skills, socials } from "@/data/portfolio";
import { awards, designTools, designWins, techInProjects } from "@/components/about/chapters";
import { projectYear } from "@/components/projects/gallery";

export type LandmarkId = "projects" | "tech" | "design" | "awards" | "contact";

export interface LandmarkItem {
  label: string;
  detail?: string;
  href?: string;
}

export interface Landmark {
  id: LandmarkId;
  /** Short name for the checklist. */
  name: string;
  eyebrow: string;
  title: string;
  blurb: string;
  items: readonly LandmarkItem[];
  link?: { href: string; label: string; external?: boolean };
  /** Glow color in the world and on the minimap. */
  color: string;
  /** Position on the island (x, z). */
  position: readonly [number, number];
}

/** Landmarks sit on a ring around the central plaza. */
const RING = 7.4;
const at = (deg: number): readonly [number, number] => {
  const a = (deg * Math.PI) / 180;
  return [Math.sin(a) * RING, -Math.cos(a) * RING];
};

const featured = projects.filter((p) => p.featured);

export const LANDMARKS: readonly Landmark[] = [
  {
    id: "projects",
    name: "Gallery easel",
    eyebrow: "Featured projects",
    title: `${projects.length} pieces in the gallery`,
    blurb: "A few of the things I've built lately. The full exhibition lives behind the grand doors.",
    items: featured.slice(0, 5).map((p) => ({ label: p.title, detail: `${p.category} · ${projectYear(p)}` })),
    link: { href: "/projects", label: "Walk the gallery" },
    color: "#f2a65a",
    position: at(0),
  },
  {
    id: "tech",
    name: "Tech totem",
    eyebrow: "Tech stack",
    title: "The tools I reach for most",
    blurb: "Counted straight from my projects, plus the languages I write every day.",
    items: [
      ...techInProjects.slice(0, 5).map((t) => ({
        label: t.tech,
        detail: `in ${t.count} project${t.count === 1 ? "" : "s"}`,
      })),
      {
        label: "Languages",
        detail: skills.find((s) => s.id === "programming")?.skills.join(", "),
      },
    ],
    color: "#6fb7d8",
    position: at(72),
  },
  {
    id: "design",
    name: "Design corner",
    eyebrow: "Design fun fact",
    title: "I also win design contests",
    blurb: `Besides code, I make infographics and visuals with ${designTools.join(" and ")}, and they've placed in competitions.`,
    items: designWins.map((a) => ({ label: a.title, detail: a.organization })),
    color: "#e47a8c",
    position: at(144),
  },
  {
    id: "awards",
    name: "Trophy stand",
    eyebrow: "Awards",
    title: "Recognition along the way",
    blurb: "Moments I'm grateful for, outside the code editor.",
    items: awards.map((a) => ({ label: a.title, detail: a.highlights?.[0] ?? a.organization })),
    color: "#e8c35a",
    position: at(216),
  },
  {
    id: "contact",
    name: "Mailbox",
    eyebrow: "Contact",
    title: "Say hello",
    blurb: contact.intro,
    items: [
      { label: contact.email, detail: "Email", href: `mailto:${contact.email}` },
      ...socials
        .filter((s) => s.platform === "linkedin" || s.platform === "github")
        .map((s) => ({ label: s.label, detail: s.platform === "github" ? "GitHub" : "LinkedIn", href: s.href })),
      { label: profile.location, detail: "Based in" },
    ],
    link: { href: `mailto:${contact.email}`, label: "Write me an email", external: true },
    color: "#8ccf8a",
    position: at(288),
  },
];

export const getLandmark = (id: LandmarkId) => LANDMARKS.find((l) => l.id === id)!;
