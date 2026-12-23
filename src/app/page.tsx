import Hero from "@/components/home/Hero";
import AboutSection from "@/components/about/AboutSection";
import GalleryCta from "@/components/home/GalleryCta";
import MomentsSection from "@/components/home/MomentsSection";
import PlaygroundCta from "@/components/home/PlaygroundCta";

export default function HomePage() {
  return (
    <>
      <Hero />
      <AboutSection />
      <GalleryCta />
      <MomentsSection />
      <PlaygroundCta />
    </>
  );
}
