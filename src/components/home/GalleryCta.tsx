"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useState, type MouseEvent } from "react";
import { projects } from "@/data/portfolio";
import { FILTERS } from "@/components/projects/gallery";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";

const wings = FILTERS.filter((f) => f.id !== "All");
const peek = projects.slice(0, 4);

/** One honey-oak leaf, styled after the grand doors in the 3D gallery. */
function Leaf({ side }: { side: "left" | "right" }) {
  const left = side === "left";
  return (
    <div
      className={`door-leaf absolute inset-y-0 w-1/2 [backface-visibility:hidden] ${
        left ? "left-0 origin-left" : "right-0 origin-right"
      }`}
    >
      <div className="relative h-full rounded-[3px] border border-[#8a5629] bg-[linear-gradient(180deg,#c48a55,#b87d48_40%,#a86f3e)] shadow-[inset_0_0_0_3px_rgba(255,255,255,0.06),inset_0_-30px_40px_-20px_rgba(0,0,0,0.25)]">
        {/* Frosted window with muntins */}
        <div className="door-window absolute left-[18%] right-[18%] top-[9%] h-[36%] overflow-hidden rounded-[2px] border-2 border-[#9c6434] bg-[radial-gradient(ellipse_at_50%_30%,#fff8ea,#ffe0ab)] transition-shadow duration-500">
          <span className="absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 bg-[#9c6434]" />
          <span className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 bg-[#9c6434]" />
        </div>
        {/* Recessed lower panel */}
        <div className="absolute bottom-[8%] left-[17%] right-[17%] h-[32%] rounded-[2px] bg-[#9d6637] p-[9%]">
          <div className="h-full rounded-[2px] bg-[#b47945] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]" />
        </div>
        {/* Brass pull */}
        <span
          className={`absolute top-[47%] h-[14%] w-[5px] rounded-full bg-[linear-gradient(90deg,#f2cd7e,#d4a24a,#a87a2c)] shadow-[0_2px_4px_rgba(0,0,0,0.35)] ${
            left ? "right-[9%]" : "left-[9%]"
          }`}
        />
      </div>
    </div>
  );
}

/**
 * Home teaser for the Projects gallery: the grand double doors, slightly ajar on
 * hover, swinging open on click before walking you into /projects.
 */
export default function GalleryCta() {
  const router = useRouter();
  const reducedMotion = usePrefersReducedMotion();
  const [opening, setOpening] = useState(false);

  const enter = (e: MouseEvent<HTMLAnchorElement>) => {
    if (reducedMotion || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    setOpening(true);
    window.setTimeout(() => router.push("/projects"), 750);
  };

  return (
    <section id="gallery" aria-labelledby="gallery-cta-title" className="relative isolate overflow-hidden py-section">
      <div aria-hidden className="lantern-halo absolute right-[8%] top-1/4 -z-10 h-[28rem] w-[34rem] opacity-70" />

      <div className="container-editorial grid grid-cols-[minmax(0,1fr)] items-center gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-20">

        {/* The doors */}
        <Link
          href="/projects"
          onClick={enter}
          aria-label="Enter the project gallery"
          data-open={opening}
          className="door group relative mx-auto block w-full max-w-[340px] sm:max-w-[460px] rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-8 focus-visible:ring-offset-background"
        >
          {/* Wall */}
          <div className="relative rounded-t-[50%_18%] rounded-b-md bg-[linear-gradient(180deg,#f8f2e8,#efe5d4)] px-[9%] pb-0 pt-[30%] shadow-lifted">
            {/* Transom arch */}
            <div className="absolute left-1/2 top-[6%] aspect-[2/1] w-[62%] -translate-x-1/2 overflow-hidden rounded-t-full border-[6px] border-b-0 border-[#c68f5b] bg-[radial-gradient(ellipse_at_50%_100%,#fff7e6,#ffdfa6)] shadow-[0_0_40px_rgba(255,214,150,0.6)]">
              {[-40, -15, 15, 40].map((deg) => (
                <span
                  key={deg}
                  className="absolute bottom-0 left-1/2 h-full w-[2px] origin-bottom bg-[#c68f5b]/70"
                  style={{ transform: `translateX(-50%) rotate(${deg}deg)` }}
                />
              ))}
            </div>
            {/* Lintel */}
            <div className="relative z-10 -mx-[4%] h-3 rounded-sm bg-[#c68f5b] shadow-[0_3px_6px_rgba(0,0,0,0.2)]" />

            {/* Doorway */}
            <div className="relative aspect-[5/6] [perspective:900px]">
              {/* What's inside: a lit corridor with real work on the walls */}
              <div aria-hidden className="absolute inset-0 overflow-hidden bg-[linear-gradient(180deg,#fff6e4,#fbe7c4_55%,#f4dcb2)]">
                <div className="absolute inset-x-0 bottom-0 h-[42%] origin-bottom bg-[linear-gradient(180deg,#7d1a22,#a6242d)] [clip-path:polygon(38%_0,62%_0,100%_100%,0_100%)]" />
                <div className="absolute left-1/2 top-[30%] h-[22%] w-[26%] -translate-x-1/2 rounded-sm bg-[radial-gradient(circle,#ffffff,#fff1d6)] shadow-[0_0_60px_30px_rgba(255,236,200,0.9)]" />
                {peek.map((p, i) => {
                  const leftSide = i % 2 === 0;
                  const depth = Math.floor(i / 2);
                  return (
                    <div
                      key={p.slug}
                      className="absolute overflow-hidden border-2 border-[#3a2a1c] bg-[#f3ead8] p-[2px] shadow-md"
                      style={{
                        width: `${30 - depth * 12}%`,
                        height: `${19 - depth * 7}%`,
                        top: `${28 + depth * 4}%`,
                        [leftSide ? "left" : "right"]: `${4 + depth * 17}%`,
                        transform: `perspective(300px) rotateY(${leftSide ? 38 : -38}deg)`,
                      }}
                    >
                      <div className="relative size-full">
                        <Image src={p.image.src} alt="" fill sizes="120px" className="object-cover object-top" />
                      </div>
                    </div>
                  );
                })}
              </div>

              <Leaf side="left" />
              <Leaf side="right" />
            </div>
          </div>

          {/* Red carpet + light spilling out */}
          <div aria-hidden className="relative mx-auto h-16 w-[56%] [perspective:300px]">
            <div className="absolute inset-0 origin-top bg-[linear-gradient(180deg,#a6242d,#7d1a22)] [clip-path:polygon(8%_0,92%_0,100%_100%,0_100%)]" />
            <div className="door-spill absolute inset-0 origin-top bg-[linear-gradient(180deg,rgba(255,230,180,0.75),transparent)] opacity-0 transition-opacity duration-500 [clip-path:polygon(8%_0,92%_0,100%_100%,0_100%)]" />
          </div>

          <span className="mt-3 block text-center font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground transition-colors group-hover:text-lantern">
            {opening ? "Stepping inside…" : "Push to enter"}
          </span>
        </Link>

                {/* Copy */}
        <div className="max-lg:order-2">
          <p className="eyebrow">Next stop · The gallery</p>
          <h2 id="gallery-cta-title" className="mt-4 font-display text-display-md text-foreground">
            Behind these doors, <span className="text-lantern-gradient italic">the work is on display.</span>
          </h2>
          <p className="mt-6 max-w-prose text-lg leading-relaxed text-muted-foreground">
            Step through the grand doors and walk a sunlit corridor where every project hangs as a framed piece.
            Look left and right, stop at whatever catches your eye, and click a frame to read its story: what I
            built, the tools behind it, and where to try it live.
          </p>

          <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-4">
            <div>
              <dt className="eyebrow text-muted-foreground">On view</dt>
              <dd className="mt-1 font-display text-4xl text-foreground">{String(projects.length).padStart(2, "0")}</dd>
            </div>
            <div>
              <dt className="eyebrow text-muted-foreground">Wings</dt>
              <dd className="mt-2 flex flex-wrap gap-2">
                {wings.map((w) => (
                  <span key={w.id} className="rounded-full border border-border px-3 py-1 text-sm text-foreground/85">
                    {w.id}
                  </span>
                ))}
              </dd>
            </div>
          </dl>

          <div className="mt-10 flex flex-wrap items-center gap-5">
            <Link
              href="/projects"
              onClick={enter}
              className="group/btn inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3.5 font-medium text-primary-foreground shadow-lantern transition-transform duration-300 ease-out-soft hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            >
              Open the doors
              <ArrowRight className="size-4 transition-transform duration-300 group-hover/btn:translate-x-1" aria-hidden />
            </Link>
            <span className="text-sm text-muted-foreground">Walk, look around, click any frame.</span>
          </div>
        </div>
      </div>
    </section>
  );
}
