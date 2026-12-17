import Link from "next/link";
import { ArrowRight, Gamepad2, MapPin, MousePointer2, Hand } from "lucide-react";
import { HeroCanvas } from "@/components/three";
import { profile } from "@/data/portfolio";

/**
 * Home hero. A server component: all text and CTAs are plain HTML that render
 * instantly; only the 3D stage is client-loaded (see HeroCanvas).
 *
 * Layout
 *  - Mobile:  character on top (≈46% of the viewport), copy + stacked full-width CTAs below.
 *  - Desktop: copy on the left, character in its lantern-lit corner on the right.
 */
export default function Hero() {
  const [primaryRole, secondaryRole] = profile.role.split("|").map((s) => s.trim());
  const stagger = (i: number) => ({ animationDelay: `${120 + i * 90}ms` });

  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden">
      {/* Atmosphere: lantern glow, floor fade and film grain. Decorative only. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="lantern-halo absolute left-1/2 top-[6%] h-[80vmin] w-[80vmin] -translate-x-1/2 rounded-full animate-flicker lg:left-[68%] lg:top-[12%]" />
        <div className="absolute inset-x-0 bottom-0 h-48 bg-warm-fade" />
        <div className="grain absolute inset-0" />
      </div>

      <div className="container-editorial grid min-h-dvh grid-cols-[minmax(0,1fr)] items-center gap-2 pb-14 pt-nav lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-8 lg:pb-0">
        {/* ---------------- 3D stage ---------------- */}
        <div className="relative order-1 h-[46svh] min-h-[300px] w-full lg:order-2 lg:h-[min(84vh,780px)]">
          <div
            role="img"
            aria-label={`Illustrated 3D avatar of ${profile.shortName} standing in a warm, lantern-lit studio and waving hello`}
            className="absolute inset-0"
          >
            <HeroCanvas className="absolute inset-0" modelUrl={profile.avatarModel} />
          </div>

          {/* Interaction hint: tells people what the character does, so nobody has to guess. */}
          <p className="glass-warm pointer-events-none absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs text-muted-foreground shadow-soft lg:bottom-8">
            <MousePointer2 aria-hidden size={14} className="hidden text-lantern lg:block" />
            <Hand aria-hidden size={14} className="text-lantern lg:hidden" />
            <span className="hidden lg:inline">Move your cursor, I&apos;ll follow it. Hover to say hi.</span>
            <span className="lg:hidden">Tap me to say hi</span>
          </p>
        </div>

        {/* ---------------- Copy & CTAs ---------------- */}
        <div className="order-2 mx-auto flex max-w-xl flex-col items-center text-center lg:order-1 lg:mx-0 lg:max-w-none lg:items-start lg:text-left">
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
