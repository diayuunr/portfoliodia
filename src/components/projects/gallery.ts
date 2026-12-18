import { projects, type Project, type ProjectCategory } from "@/data/portfolio";

export type Filter = "All" | ProjectCategory;

/** Tabs come straight from the data: "All" plus each category that has projects, in data order. */
export const FILTERS: readonly { id: Filter; count: number }[] = [
  { id: "All", count: projects.length },
  ...[...new Set(projects.map((p) => p.category))].map((id) => ({
    id,
    count: projects.filter((p) => p.category === id).length,
  })),
];

export function filterProjects(filter: Filter): readonly Project[] {
  return filter === "All" ? projects : projects.filter((p) => p.category === filter);
}

/** The year a project ended, e.g. "Feb 2026 – Mar 2026" → "2026". */
export function projectYear(p: Project): string {
  const years = p.duration.match(/\d{4}/g);
  return years ? years[years.length - 1] : p.duration;
}

/** First sentence of the description, used as the wall caption. */
export function projectSummary(p: Project): string {
  const match = p.description.match(/^.*?[.!?](\s|$)/);
  return (match ? match[0] : p.description).trim();
}
