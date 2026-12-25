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
  /** Short Monopoly property name for the leaderboard & deed header. */
  name: string;
  eyebrow: string;
  title: string;
  blurb: string;
  items: readonly LandmarkItem[];
  link?: { href: string; label: string; external?: boolean };
  /** Monopoly color-group accent in the 3D city and on the minimap. */
  color: string;
  /** Position on the 16-tile Yogyakarta Monopoly perimeter track (x, z). */
  position: readonly [number, number];
}

const featured = projects.filter((p) => p.featured);

export const LANDMARKS: readonly Landmark[] = [
  {
    id: "projects",
    name: "Jl. Malioboro",
    eyebrow: "Property · Featured Projects",
    title: `${projects.length} pieces in the gallery`,
    blurb: "A few of the things I've built lately. The full exhibition lives behind the grand doors.",
    items: featured.slice(0, 5).map((p) => ({ label: p.title, detail: `${p.category} · ${projectYear(p)}` })),
    link: { href: "/projects", label: "Walk the gallery" },
    color: "#f2a65a",
    position: [4.8, 9.6],
  },
  {
    id: "tech",
    name: "UGM Bulaksumur",
    eyebrow: "Property · Tech Stack",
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
    position: [0, -9.6],
  },
  {
    id: "design",
    name: "Museum Batik",
    eyebrow: "Property · Design Fun Fact",
    title: "I also win design contests",
    blurb: `Besides code, I make infographics and visuals with ${designTools.join(" and ")}, and they've placed in competitions.`,
    items: designWins.map((a) => ({ label: a.title, detail: a.organization })),
    color: "#e47a8c",
    position: [9.6, 0],
  },
  {
    id: "awards",
    name: "Keraton Yogyakarta",
    eyebrow: "Property · Awards",
    title: "Recognition along the way",
    blurb: "Moments I'm grateful for, outside the code editor.",
    items: awards.map((a) => ({ label: a.title, detail: a.highlights?.[0] ?? a.organization })),
    color: "#e8c35a",
    position: [-9.6, 4.8],
  },
  {
    id: "contact",
    name: "Kantor Pos Besar",
    eyebrow: "Property · Contact",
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
    position: [9.6, 4.8],
  },
];

export const getLandmark = (id: LandmarkId) => LANDMARKS.find((l) => l.id === id)!;
