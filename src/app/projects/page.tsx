import type { Metadata } from "next";
import ProjectGallery from "@/components/projects/ProjectGallery";

export const metadata: Metadata = {
  title: "Projects",
  description: "A curated gallery of web and mobile projects by Diayu.",
};

export default function ProjectsPage() {
  return <ProjectGallery />;
}
