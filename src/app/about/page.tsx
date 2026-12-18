import type { Metadata } from "next";
import AboutExperience from "@/components/about/AboutExperience";
import { profile } from "@/data/portfolio";

export const metadata: Metadata = {
  title: "About & Experience",
  description: `About ${profile.fullName}: background, tech stack, design work and organizational experience.`,
};

export default function AboutPage() {
  return <AboutExperience />;
}
