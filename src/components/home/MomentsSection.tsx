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
      className="relative isolate flex min-h-dvh flex-col justify-center overflow-hidden py-16 md:min-h-0 md:py-20 lg:py-24"
    >
      <MomentsMarquee photos={photos} source={source} />
    </section>
  );
}
