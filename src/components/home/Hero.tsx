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
        <div className="lantern-halo absolute left-1/2 top-[6%] h-[76vmin] w-[76vmin] -translate-x-1/2 rounded-full animate-flicker lg:left-[28%] lg:top-[14%]" />
        <div className="absolute inset-x-0 bottom-0 h-48 bg-warm-fade" />
        <div className="grain absolute inset-0" />
      </div>

      <div className="container-editorial grid min-h-dvh grid-cols-[minmax(0,1fr)] items-center gap-8 pb-14 pt-[calc(4.5rem+1.5rem)] lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1fr)] lg:gap-12 lg:pb-0 lg:pt-nav">
        {/* ---------------- Vintage Polaroid photo stack (Left on desktop, Top on mobile) ---------------- */}
        <div className="order-1 flex w-full items-center justify-center">
          <HeroPolaroids />
        </div>

        {/* ---------------- Copy & CTAs (Right on desktop, Bottom on mobile) ---------------- */}
        <div className="order-2 mx-auto flex max-w-xl flex-col items-center text-center lg:mx-0 lg:max-w-none lg:items-start lg:text-left">
          <p className="eyebrow mb-5 flex items-center gap-2 animate-fade-up" style={stagger(0)}>
            <MapPin aria-hidden size={13} />
            {profile.location}
          </p>

          <h1 id="hero-title" className="text-display-md lg:text-display-lg animate-fade-up" style={stagger(1)}>
            Hi, <span className="text-lantern-gradient italic">{profile.shortName}</span>
            <br className="hidden sm:block" /> is here!
          </h1>

          <p
            className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-mono text-sm text-foreground/85 animate-fade-up lg:justify-start"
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

          {/* On phones the tagline drops below the CTAs so both buttons sit right under the character. */}
          <p
            className="mt-6 max-w-prose text-base leading-relaxed text-muted-foreground animate-fade-up max-lg:order-1 md:text-lg"
            style={stagger(3)}
          >
            {profile.tagline}
          </p>

          <div
            className="mt-7 flex w-full flex-col gap-3 lg:mt-9 animate-fade-up sm:w-auto sm:flex-row sm:gap-4"
            style={stagger(4)}
          >
            <Link
              href="/projects"
              className="group inline-flex h-14 items-center justify-center gap-2.5 rounded-full bg-lantern px-7 text-base font-semibold text-primary-foreground shadow-lantern transition-[transform,background-color] duration-200 ease-out-soft hover:-translate-y-0.5 hover:bg-lantern-deep active:translate-y-0 sm:h-12"
            >
              Explore Gallery
              <ArrowRight aria-hidden size={18} className="transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
            <Link
              href="/playground"
              className="group inline-flex h-14 items-center justify-center gap-2.5 rounded-full border border-foreground/20 bg-surface/60 px-7 text-base font-semibold text-foreground backdrop-blur transition-[transform,border-color,background-color] duration-200 ease-out-soft hover:-translate-y-0.5 hover:border-lantern/60 hover:bg-surface-raised active:translate-y-0 sm:h-12"
            >
              <Gamepad2 aria-hidden size={18} className="text-lantern transition-transform duration-200 group-hover:rotate-[-8deg]" />
              Play Interactive Mode
            </Link>
          </div>

          <p className="mt-4 text-xs text-muted-foreground/80 animate-fade-up" style={stagger(5)}>
            Gallery = my projects at a glance · Interactive Mode = a small 3D world to explore
          </p>
        </div>
      </div>
    </section>
  );
}
