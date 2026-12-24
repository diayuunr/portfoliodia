import Link from "next/link";
import { ArrowRight, Gamepad2, MapPin } from "lucide-react";
import HeroPolaroids from "@/components/home/HeroPolaroids";
import { profile } from "@/data/portfolio";

/**
 * Home hero. Keeps all editorial text and CTAs as plain server-rendered HTML,
 * paired with an interactive vintage Polaroid / 35mm film stack of portraits.
 *
 * Layout
 *  - Mobile:  Polaroid stack on top, copy + stacked full-width CTAs below.
 *  - Desktop: Polaroid stack in its lantern-lit studio corner on the left, copy & CTAs on the right.
 */
export default function Hero() {
  const [primaryRole, secondaryRole] = profile.role.split("|").map((s) => s.trim());
  const stagger = (i: number) => ({ animationDelay: `${120 + i * 90}ms` });

  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden">
      {/* Atmosphere: lantern glow behind the Polaroids, floor fade and film grain. Decorative only. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="lantern-halo absolute left-1/2 top-[6%] h-[76vmin] w-[76vmin] -translate-x-1/2 rounded-full animate-flicker md:left-[26%] md:top-[14%]" />
        <div className="absolute inset-x-0 bottom-0 h-48 bg-warm-fade" />
        <div className="grain absolute inset-0" />
      </div>

      <div className="container-editorial grid min-h-dvh grid-cols-1 items-center gap-5 pb-10 pt-[calc(4.5rem+0.75rem)] md:grid-cols-2 md:gap-10 md:py-10 lg:grid-cols-[minmax(0,0.86fr)_minmax(0,1.14fr)] lg:gap-12">
        {/* ---------------- Vintage Polaroid photo stack (Left on tablet/desktop, Top on phone) ---------------- */}
        <div className="flex w-full items-center justify-center">
          <HeroPolaroids />
        </div>

        {/* ---------------- Copy & CTAs (Right on tablet/desktop, Bottom on phone) ---------------- */}
        <div className="mx-auto flex max-w-xl flex-col items-center text-center md:mx-0 md:max-w-none md:items-start md:text-left">
          <p className="eyebrow mb-2.5 flex items-center justify-center gap-2 animate-fade-up md:mb-5 md:justify-start" style={stagger(0)}>
            <MapPin aria-hidden size={13} />
            {profile.location}
          </p>

          <h1
            id="hero-title"
            className="text-[1.95rem] leading-[1.08] sm:text-display-sm md:text-[clamp(2.15rem,3.4vw,3.35rem)] lg:whitespace-nowrap animate-fade-up"
            style={stagger(1)}
          >
            Hi,{" "}
            <span className="relative inline-block">
              <span className="text-lantern-gradient italic">{profile.shortName}</span>
              {/* Subtle hand-drawn brush underline */}
              <svg
                aria-hidden
                viewBox="0 0 120 12"
                preserveAspectRatio="none"
                className="pointer-events-none absolute -bottom-1 left-0 h-2.5 w-full text-lantern/65"
              >
                <path
                  d="M2 8.5 C 28 3.5, 68 3.2, 118 7.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </span>{" "}
            is here!
          </h1>

          <p
            className="mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 font-mono text-xs text-foreground/85 animate-fade-up sm:text-sm md:mt-5 md:justify-start md:gap-x-3"
            style={stagger(2)}
          >
            <span>{primaryRole}</span>
            {secondaryRole && (
              <>
                <span aria-hidden className="h-1 w-1 rounded-full bg-lantern" />
                <span>{secondaryRole}</span>
              </>
            )}
          </p>

          <p
            className="mt-3.5 max-w-[36ch] text-xs leading-relaxed text-muted-foreground animate-fade-up sm:max-w-prose sm:text-sm md:mt-6 md:text-base"
            style={stagger(3)}
          >
            {profile.tagline}
          </p>

          <div
            className="mt-5 flex w-full max-w-sm flex-col gap-2.5 animate-fade-up sm:w-auto sm:max-w-none sm:flex-row sm:gap-4 md:mt-7 lg:mt-9"
            style={stagger(4)}
          >
            <Link
              href="/#gallery"
              className="group inline-flex h-12 items-center justify-center gap-2 rounded-full bg-lantern px-6 text-sm font-semibold text-primary-foreground shadow-lantern transition-[transform,background-color] duration-200 ease-out-soft hover:-translate-y-0.5 hover:bg-lantern-deep active:translate-y-0 sm:px-7 sm:text-base"
            >
              Explore Gallery
              <ArrowRight aria-hidden size={17} className="transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
            <Link
              href="/#playground"
              className="group inline-flex h-12 items-center justify-center gap-2 rounded-full border border-foreground/20 bg-surface/60 px-6 text-sm font-semibold text-foreground backdrop-blur transition-[transform,border-color,background-color] duration-200 ease-out-soft hover:-translate-y-0.5 hover:border-lantern/60 hover:bg-surface-raised active:translate-y-0 sm:px-7 sm:text-base"
            >
              <Gamepad2 aria-hidden size={17} className="text-lantern transition-transform duration-200 group-hover:rotate-[-8deg]" />
              Play Interactive Mode
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
