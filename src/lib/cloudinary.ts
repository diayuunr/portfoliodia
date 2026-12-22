/**
 * Server-only Cloudinary integration for the "Moments in Frames" photo marquee.
 *
 * Reads credentials strictly from environment variables (`CLOUDINARY_CLOUD_NAME`,
 * `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_MOMENTS_FOLDER`),
 * validates inputs, caches results via Next.js ISR (`revalidate: 3600`), and
 * falls back gracefully to local studio snapshots when unconfigured or offline.
 */

export interface MomentPhoto {
  /** Stable unique identifier (Cloudinary public_id or fallback slug). */
  id: string;
  /** Optimized URL for marquee card display. */
  thumbUrl: string;
  /** Higher-resolution URL for the interactive lightbox modal. */
  fullUrl: string;
  /** Short title shown on the Polaroid frame. */
  title: string;
  /** Descriptive story / caption explaining what the photo is about. */
  description: string;
  /** Optional date or location badge (e.g. "Surabaya · 2025"). */
  meta?: string;
  /** Four-digit year the photo was taken (e.g. "2025") for the 35mm film edge stamp. */
  year?: string;
  /** Natural aspect ratio width (fallback 4). */
  width: number;
  /** Natural aspect ratio height (fallback 3). */
  height: number;
}

export interface MomentsFetchResult {
  photos: MomentPhoto[];
  source: "cloudinary" | "fallback";
}

interface CloudinaryResource {
  public_id?: string;
  asset_id?: string;
  filename?: string;
  display_name?: string;
  secure_url?: string;
  width?: number;
  height?: number;
  created_at?: string;
  image_metadata?: Record<string, string | undefined>;
  context?: Record<string, unknown> & {
    custom?: Record<string, string | undefined>;
    caption?: string;
    alt?: string;
    date?: string;
    location?: string;
  };
}

interface CloudinarySearchResponse {
  resources?: CloudinaryResource[];
}

const VALID_CLOUD_NAME = /^[a-zA-Z0-9_-]+$/;
const VALID_FOLDER_NAME = /^[a-zA-Z0-9/_-]+$/;
const REVALIDATE_SECONDS = 3600;

/** Local studio fallback snapshots used when Cloudinary env vars are not yet configured. */
const FALLBACK_MOMENTS: readonly MomentPhoto[] = [
  {
    id: "fallback-portrait-studio",
    thumbUrl: "/images/hero/diayu-portrait-black.jpg",
    fullUrl: "/images/hero/diayu-portrait-black.jpg",
    title: "Evening studio portrait",
    description:
      "A quiet moment before diving into UI sketches, motion experiments, and late-night frontend builds.",
    meta: "Studio · Portrait",
    year: "2025",
    width: 4,
    height: 5,
  },
  {
    id: "fallback-campus-pdh",
    thumbUrl: "/images/hero/diayu-portrait-pdh.jpg",
    fullUrl: "/images/hero/diayu-portrait-pdh.jpg",
    title: "Campus organization day",
    description:
      "Wearing the student organization uniform between committee briefings, tech workshops, and team discussions.",
    meta: "Campus · Life",
    year: "2025",
    width: 4,
    height: 5,
  },
  {
    id: "fallback-desk-corner",
    thumbUrl: "/images/about/desk-portrait.jpg",
    fullUrl: "/images/about/desk-portrait.jpg",
    title: "At the work desk",
    description:
      "Where wireframes turn into interactive web prototypes—surrounded by notes, warm light, and playlists.",
    meta: "Desk · Everyday",
    year: "2025",
    width: 4,
    height: 3,
  },
  {
    id: "fallback-sosiomap-frame",
    thumbUrl: "/images/projects/port-sosiomap.png",
    fullUrl: "/images/projects/port-sosiomap.png",
    title: "Mapping social impact",
    description:
      "Behind the scenes of building SosioMap—iterating on map clarity and community reporting flows.",
    meta: "Build · Snapshot",
    year: "2025",
    width: 16,
    height: 10,
  },
  {
    id: "fallback-gardu-frame",
    thumbUrl: "/images/projects/gardu-landing-page.jpeg",
    fullUrl: "/images/projects/gardu-landing-page.jpeg",
    title: "Gardu route safety sprint",
    description:
      "Design and prototyping sprint exploring heatmap visualizations and safer commuter routes.",
    meta: "Design · Sprint",
    year: "2024",
    width: 16,
    height: 10,
  },
  {
    id: "fallback-signify-frame",
    thumbUrl: "/images/projects/signify.jpg",
    fullUrl: "/images/projects/signify.jpg",
    title: "Inclusive tech exploration",
    description:
      "Testing accessible interactions and sign-language learning flows for Signify.",
    meta: "Research · Prototype",
    year: "2024",
    width: 16,
    height: 10,
  },
];

/**
 * Turns a raw Cloudinary filename or public_id into a readable title fallback.
 *
 * @param raw - Raw filename or public_id string
 * @returns Human-readable title string
 */
function humanizeFilename(raw: string): string {
  const leaf = raw.split("/").pop() ?? raw;
  const cleaned = leaf
    .replace(/\.[a-zA-Z0-9]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "Captured moment";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/**
 * Injects Cloudinary automatic format/quality/resize transformations into a secure URL.
 *
 * @param secureUrl - Original Cloudinary `secure_url`
 * @param width - Target max width in pixels
 * @returns Transformed Cloudinary delivery URL
 */
function buildCloudinaryTransformUrl(secureUrl: string, width: number): string {
  const marker = "/image/upload/";
  const idx = secureUrl.indexOf(marker);
  if (idx === -1) return secureUrl;
  const prefix = secureUrl.slice(0, idx + marker.length);
  const suffix = secureUrl.slice(idx + marker.length);
  return `${prefix}f_auto,q_auto,w_${width},c_limit/${suffix}`;
}

/**
 * Extracts a trimmed string field from Cloudinary's `context` (supports both flat
 * and nested `context.custom` structures).
 *
 * @param resource - Cloudinary resource object
 * @param key - Metadata key name
 * @returns Trimmed string value or undefined
 */
function readContextField(resource: CloudinaryResource, key: string): string | undefined {
  const ctx = resource.context;
  if (!ctx) return undefined;
  const customVal = ctx.custom?.[key];
  if (typeof customVal === "string" && customVal.trim()) return customVal.trim();
  const directVal = ctx[key];
  if (typeof directVal === "string" && directVal.trim()) return directVal.trim();
  return undefined;
}

/**
 * Extracts a 4-digit year (1900–2099) from a date string or EXIF timestamp.
 *
 * @param raw - Arbitrary date or EXIF string (e.g. "2024:08:12 14:22:01" or "May 2025")
 * @returns 4-digit year string or undefined
 */
function extractYear(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const match = raw.match(/\b(19|20)\d{2}\b/);
  return match?.[0];
}

/**
 * Normalizes a Cloudinary resource record into a safe `MomentPhoto` view model.
 *
 * @param resource - Raw Cloudinary API resource
 * @param index - Zero-based index for fallback ID generation
 * @returns Normalized `MomentPhoto` or `null` if the URL is invalid
 */
function normalizeResource(resource: CloudinaryResource, index: number): MomentPhoto | null {
  const secureUrl = resource.secure_url;
  if (!secureUrl || !secureUrl.startsWith("https://res.cloudinary.com/")) {
    return null;
  }

  const rawName = resource.display_name || resource.filename || resource.public_id || `moment-${index + 1}`;
  const title = readContextField(resource, "caption") || humanizeFilename(rawName);
  const description =
    readContextField(resource, "alt") ||
    readContextField(resource, "description") ||
    `Snapshot captured as part of Diayu's personal moments (${title}).`;

  const date = readContextField(resource, "date");
  const location = readContextField(resource, "location");
  const exifDate =
    resource.image_metadata?.DateTimeOriginal ||
    resource.image_metadata?.CreateDate ||
    resource.image_metadata?.DateCreated;
  const uploadYear = resource.created_at ? String(new Date(resource.created_at).getFullYear()) : undefined;
  const year =
    extractYear(date) ||
    extractYear(exifDate) ||
    (uploadYear && uploadYear !== "NaN" ? uploadYear : undefined);

  const metaParts = [location, date].filter(Boolean);
  const meta = metaParts.length > 0 ? metaParts.join(" · ") : year;

  return {
    id: resource.asset_id || resource.public_id || `cloudinary-${index}`,
    thumbUrl: buildCloudinaryTransformUrl(secureUrl, 760),
    fullUrl: buildCloudinaryTransformUrl(secureUrl, 1600),
    title,
    description,
    meta,
    year,
    width: resource.width && resource.width > 0 ? resource.width : 4,
    height: resource.height && resource.height > 0 ? resource.height : 3,
  };
}

/**
 * Fetches personal moment photos from Cloudinary on the server with ISR caching.
 * Automatically falls back to curated local snapshots if credentials are missing
 * or if Cloudinary is temporarily unreachable.
 *
 * @returns Object containing normalized `photos` and the active `source`
 */
export async function getMomentPhotos(): Promise<MomentsFetchResult> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  const folder = (process.env.CLOUDINARY_MOMENTS_FOLDER || "portfolio-moments").trim();

  if (!cloudName || !apiKey || !apiSecret) {
    return { photos: [...FALLBACK_MOMENTS], source: "fallback" };
  }

  if (!VALID_CLOUD_NAME.test(cloudName) || !VALID_FOLDER_NAME.test(folder)) {
    console.warn("[cloudinary] Invalid CLOUDINARY_CLOUD_NAME or CLOUDINARY_MOMENTS_FOLDER format; using fallback.");
    return { photos: [...FALLBACK_MOMENTS], source: "fallback" };
  }

  try {
    const authToken = Buffer.from(`${apiKey}:${apiSecret}`).toString("base64");
    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/resources/search`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Basic ${authToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        expression: `resource_type:image AND (asset_folder="${folder}" OR folder="${folder}")`,
        with_field: ["context", "tags", "image_metadata"],
        sort_by: [{ created_at: "desc" }],
        max_results: 40,
      }),
      next: { revalidate: REVALIDATE_SECONDS },
    });

    if (!response.ok) {
      console.warn(`[cloudinary] Search API responded with status ${response.status}; using fallback.`);
      return { photos: [...FALLBACK_MOMENTS], source: "fallback" };
    }

    const payload = (await response.json()) as CloudinarySearchResponse;
    const normalized = (payload.resources ?? [])
      .map((item, idx) => normalizeResource(item, idx))
      .filter((item): item is MomentPhoto => item !== null);

    if (normalized.length === 0) {
      console.info(`[cloudinary] No images found in folder "${folder}"; using fallback.`);
      return { photos: [...FALLBACK_MOMENTS], source: "fallback" };
    }

    return { photos: normalized, source: "cloudinary" };
  } catch (error) {
    console.warn("[cloudinary] Failed to fetch moments; falling back to local frames.", error);
    return { photos: [...FALLBACK_MOMENTS], source: "fallback" };
  }
}
