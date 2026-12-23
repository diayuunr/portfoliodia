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
      className="relative isolate overflow-hidden pb-10 pt-20 sm:pb-14 sm:pt-24 lg:pb-16 lg:pt-28"
    >
      <MomentsMarquee photos={photos} source={source} />
    </section>
  );
}
