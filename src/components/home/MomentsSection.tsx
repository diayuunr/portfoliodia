import { getMomentPhotos } from "@/lib/cloudinary";
import MomentsMarquee from "./MomentsMarquee";

/**
 * Server Component section mounted on the home page after `GalleryCta`.
 * Fetches optimized photo metadata from Cloudinary on the server (with ISR caching
 * and safe local fallback) and passes plain serializable props to `MomentsMarquee`.
 */
export default async function MomentsSection() {
  const { photos, source } = await getMomentPhotos();

  return (
    <section
      id="moments"
      aria-labelledby="moments-title"
      className="section relative isolate overflow-hidden"
    >
      {/* Subtle warm lantern ambient backdrop matching the studio theme */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="lantern-halo absolute right-[12%] top-[18%] h-[52vmin] w-[52vmin] rounded-full opacity-35" />
      </div>

      <MomentsMarquee photos={photos} source={source} />
    </section>
  );
}
