"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { ArrowRight, Gamepad2 } from "lucide-react";
import { LANDMARKS, type Landmark } from "@/components/playground/landmarks";

/**
 * Engraved cartographic coordinates on the island plate (viewBox 0 0 420 230)
 * using classic Roman numerals so no bulky UI pills obscure the map illustration.
 */
const MAP_MARKERS: readonly { x: number; y: number; roman: string }[] = [
  { x: 212, y: 54, roman: "I" }, // Gallery easel
  { x: 316, y: 102, roman: "II" }, // Tech totem
  { x: 274, y: 176, roman: "III" }, // Design corner
  { x: 146, y: 174, roman: "IV" }, // Trophy stand
  { x: 104, y: 102, roman: "V" }, // Mailbox
];

/**
 * Home-page CTA section inviting visitors into the full-screen 3D `/playground` island.
 * Designed as an authentic vintage letterpress / botanical trail map plate printed on
 * textured cotton paper—with double hairline borders, coordinate ticks, an engraved
 * compass rose, clean Roman-numeral map markers, and a classic printed legend below.
 */
export default function PlaygroundCta() {
  const paperGrainId = useId().replace(/:/g, "");
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const selected: Landmark = LANDMARKS[selectedIndex] ?? LANDMARKS[0];
  const selectedMarker = MAP_MARKERS[selectedIndex] ?? MAP_MARKERS[0];

  return (
    <section
      id="playground"
      aria-labelledby="playground-cta-title"
      className="relative isolate overflow-hidden py-10 sm:py-14 lg:py-16"
    >
      <div className="container-editorial grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-14">
        {/* ---------------- Vintage Letterpress Cartographic Map Plate ---------------- */}
        <div className="relative mx-auto w-full max-w-[520px]">
          {/* Subtle aged secondary paper sheet peeking beneath for physical depth */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 translate-x-1.5 translate-y-2 rotate-[1.4deg] rounded-[2px] border border-[#b9a585]/40 bg-[#dfd0b4]/90 shadow-md"
          />

          {/* Primary textured cotton-paper map sheet */}
          <div className="relative -rotate-[0.7deg] overflow-hidden rounded-[2px] border border-[#c8b698] bg-[#efe5cf] p-3.5 text-[#2b2118] shadow-[0_22px_48px_-18px_rgba(0,0,0,0.75)] transition-transform duration-500 ease-out-soft hover:rotate-0 sm:p-4">
            {/* Real subtle cotton-paper fiber grain overlay */}
            <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14] mix-blend-multiply">
              <filter id={paperGrainId}>
                <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch" />
              </filter>
              <rect width="100%" height="100%" filter={`url(#${paperGrainId})`} />
            </svg>

            {/* Warm aged-edge paper vignette */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_58%,rgba(130,98,62,0.22)_100%)]"
            />

            {/* Classic Double-Rule Letterpress Inner Border */}
            <div className="relative border border-[#2b2118]/55 p-1">
              <div className="border border-[#2b2118]/25 px-3.5 py-3 sm:px-4 sm:py-3.5">
                {/* Vintage Plate Masthead */}
                <div className="flex items-end justify-between gap-2 border-b border-[#2b2118]/25 pb-2">
                  <div>
                    <p className="font-mono text-[8.5px] uppercase tracking-[0.26em] text-[#6d5640]">
                      Plate IV · Topographic Survey
                    </p>
                    <p className="mt-0.5 font-display text-base tracking-tight text-[#241b13] sm:text-lg">
                      The Studio Island
                    </p>
                  </div>
                  <div className="text-right font-mono text-[8.5px] uppercase tracking-[0.2em] text-[#7a422e]">
                    <p>7°47&apos;S · 110°22&apos;E</p>
                    <p className="text-[#6d5640]">Scale 1 : 250</p>
                  </div>
                </div>

                {/* Engraved Map Illustration + Roman Numeral Markers */}
                <div className="relative my-2.5 aspect-[420/230] w-full select-none border border-[#2b2118]/20 bg-[#e9ddc3]/65">
                  <svg
                    viewBox="0 0 420 230"
                    className="h-full w-full"
                    role="img"
                    aria-label="Vintage topographic map of the 3D studio island with five Roman numeral landmarks"
                  >
                    {/* Fine antique map coordinate ticks along all four edges */}
                    <g stroke="#2b2118" strokeOpacity="0.28" strokeWidth="0.75">
                      {[42, 84, 126, 168, 210, 252, 294, 336, 378].map((tx) => (
                        <g key={tx}>
                          <line x1={tx} y1="0" x2={tx} y2="5" />
                          <line x1={tx} y1="225" x2={tx} y2="230" />
                        </g>
                      ))}
                      {[38, 76, 115, 154, 192].map((ty) => (
                        <g key={ty}>
                          <line x1="0" y1={ty} x2="5" y2={ty} />
                          <line x1="415" y1={ty} x2="420" y2={ty} />
                        </g>
                      ))}
                    </g>

                    {/* Faint sepia latitude / longitude rhumb lines */}
                    <g stroke="#2b2118" strokeOpacity="0.08" strokeWidth="0.6">
                      <line x1="210" y1="0" x2="210" y2="230" />
                      <line x1="0" y1="115" x2="420" y2="115" />
                      <line x1="90" y1="0" x2="330" y2="230" />
                      <line x1="330" y1="0" x2="90" y2="230" />
                    </g>

                    {/* Outer coastal water-line ripple contours (engraved cartography style) */}
                    <path
                      d="M 66 116 C 54 74, 102 28, 174 22 C 244 16, 322 36, 354 82 C 380 120, 366 182, 318 206 C 266 230, 166 228, 112 204 C 66 184, 76 150, 66 116 Z"
                      fill="none"
                      stroke="#2b2118"
                      strokeOpacity="0.12"
                      strokeWidth="0.8"
                    />
                    <path
                      d="M 74 116 C 64 78, 108 35, 176 29 C 240 24, 314 42, 344 84 C 368 118, 356 175, 312 198 C 264 221, 170 220, 120 198 C 78 179, 84 148, 74 116 Z"
                      fill="none"
                      stroke="#2b2118"
                      strokeOpacity="0.2"
                      strokeWidth="0.8"
                      strokeDasharray="2 3"
                    />

                    {/* Main vintage olive-wash island landmass */}
                    <path
                      d="M 82 116 C 72 82, 114 42, 178 36 C 238 30, 306 48, 334 86 C 356 118, 346 168, 304 190 C 260 212, 176 212, 128 190 C 88 172, 92 146, 82 116 Z"
                      fill="#d6d1b6"
                      fillOpacity="0.72"
                      stroke="#2b2118"
                      strokeWidth="1.35"
                    />

                    {/* Nested topographic elevation contours */}
                    <path
                      d="M 106 118 C 100 92, 134 62, 186 58 C 236 54, 288 68, 308 98 C 324 122, 314 158, 282 174 C 246 192, 182 192, 144 174 C 114 160, 112 138, 106 118 Z"
                      fill="#cbc6a8"
                      fillOpacity="0.45"
                      stroke="#2b2118"
                      strokeOpacity="0.26"
                      strokeWidth="0.85"
                    />
                    <path
                      d="M 148 118 C 146 98, 172 84, 208 82 C 242 80, 272 94, 278 116 C 284 136, 266 154, 232 158 C 196 162, 152 146, 148 118 Z"
                      fill="#e3d9be"
                      fillOpacity="0.75"
                      stroke="#2b2118"
                      strokeOpacity="0.24"
                      strokeWidth="0.8"
                    />

                    {/* Dotted surveyor trail paths from central plaza (210, 118) to each marker */}
                    {MAP_MARKERS.map((m, idx) => {
                      const isSel = idx === selectedIndex;
                      const midX = (210 + m.x) / 2 + (idx % 2 === 0 ? -9 : 9);
                      const midY = (118 + m.y) / 2 + (idx % 2 === 0 ? 6 : -6);
                      return (
                        <path
                          key={m.roman}
                          d={`M 210 118 Q ${midX} ${midY}, ${m.x} ${m.y}`}
                          fill="none"
                          stroke={isSel ? "#9c432c" : "#3a2d21"}
                          strokeOpacity={isSel ? 0.95 : 0.38}
                          strokeWidth={isSel ? 1.65 : 1}
                          strokeDasharray={isSel ? "4 2.5" : "2 3.5"}
                        />
                      );
                    })}

                    {/* Central Plaza engraved star-dot */}
                    <circle cx="210" cy="118" r="7.5" fill="#efe5cf" stroke="#2b2118" strokeWidth="1.1" />
                    <circle cx="210" cy="118" r="2.2" fill="#9c432c" />
                    <text
                      x="210"
                      y="136"
                      textAnchor="middle"
                      fill="#4f3e2f"
                      fontSize="7.5"
                      fontFamily="Georgia, serif"
                      fontStyle="italic"
                      letterSpacing="1.2"
                    >
                      Central Plaza
                    </text>

                    {/* Classic engraved 8-point compass rose in bottom-left */}
                    <g transform="translate(42, 186)" stroke="#2b2118" strokeWidth="0.8" opacity="0.72">
                      <circle cx="0" cy="0" r="14" fill="none" strokeOpacity="0.35" />
                      <polygon points="0,-17 2.8,-2.8 0,0 -2.8,-2.8" fill="#9c432c" stroke="none" />
                      <polygon points="0,17 2.8,2.8 0,0 -2.8,2.8" fill="#2b2118" fillOpacity="0.45" stroke="none" />
                      <polygon points="17,0 2.8,2.8 0,0 2.8,-2.8" fill="#2b2118" fillOpacity="0.45" stroke="none" />
                      <polygon points="-17,0 -2.8,2.8 0,0 -2.8,-2.8" fill="#2b2118" fillOpacity="0.45" stroke="none" />
                      <line x1="-8" y1="-8" x2="8" y2="8" strokeOpacity="0.45" />
                      <line x1="8" y1="-8" x2="-8" y2="8" strokeOpacity="0.45" />
                      <text
                        x="0"
                        y="-21"
                        textAnchor="middle"
                        fill="#2b2118"
                        stroke="none"
                        fontSize="7.5"
                        fontFamily="Georgia, serif"
                        fontWeight="600"
                      >
                        N
                      </text>
                    </g>

                    {/* Tiny engraved scale bar in bottom-right */}
                    <g transform="translate(342, 208)" stroke="#2b2118" strokeWidth="0.8" opacity="0.65">
                      <line x1="0" y1="0" x2="54" y2="0" />
                      <line x1="0" y1="-3" x2="0" y2="3" />
                      <line x1="27" y1="-2" x2="27" y2="2" />
                      <line x1="54" y1="-3" x2="54" y2="3" />
                      <text
                        x="27"
                        y="-6"
                        textAnchor="middle"
                        fill="#4f3e2f"
                        stroke="none"
                        fontSize="6.5"
                        fontFamily="var(--font-mono), monospace"
                        letterSpacing="0.8"
                      >
                        50 STEPS
                      </text>
                    </g>
                  </svg>

                  {/* Clean Roman-numeral engraved wax/ink map markers (no bulky UI pills) */}
                  {LANDMARKS.map((landmark, idx) => {
                    const marker = MAP_MARKERS[idx];
                    if (!marker) return null;
                    const isSel = idx === selectedIndex;
                    return (
                      <button
                        key={landmark.id}
                        type="button"
                        onClick={() => setSelectedIndex(idx)}
                        onMouseEnter={() => setSelectedIndex(idx)}
                        aria-pressed={isSel}
                        aria-label={`Stop ${marker.roman}: ${landmark.name}`}
                        style={{
                          left: `${(marker.x / 420) * 100}%`,
                          top: `${(marker.y / 230) * 100}%`,
                        }}
                        className={`absolute grid size-6 -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full border font-display text-[11px] font-semibold transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9c432c] sm:size-7 sm:text-xs ${
                          isSel
                            ? "z-10 scale-110 border-[#9c432c] bg-[#9c432c] text-[#f5ebd6] shadow-sm"
                            : "border-[#2b2118]/65 bg-[#efe5cf] text-[#2b2118] hover:border-[#9c432c] hover:text-[#9c432c]"
                        }`}
                      >
                        {marker.roman}
                      </button>
                    );
                  })}
                </div>

                {/* Classic Printed Map Legend (2-column index) */}
                <ul
                  aria-label="Island landmarks legend"
                  className="grid grid-cols-2 gap-x-4 gap-y-1 border-b border-[#2b2118]/20 pb-2.5 sm:grid-cols-3"
                >
                  {LANDMARKS.map((landmark, idx) => {
                    const marker = MAP_MARKERS[idx];
                    const isSel = idx === selectedIndex;
                    return (
                      <li key={landmark.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedIndex(idx)}
                          onMouseEnter={() => setSelectedIndex(idx)}
                          className={`flex w-full cursor-pointer items-baseline gap-1.5 text-left text-[11px] transition-colors ${
                            isSel
                              ? "font-semibold text-[#9c432c]"
                              : "text-[#4f3e2f] hover:text-[#241b13]"
                          }`}
                        >
                          <span className="w-4 shrink-0 font-display text-[10.5px] italic">
                            {marker?.roman}.
                          </span>
                          <span className="truncate">{landmark.name}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>

                {/* Quiet Printed Curator Footnote (fixed height so plate never shifts) */}
                <div className="flex h-[68px] flex-col justify-center overflow-hidden pt-2">
                  <p className="truncate font-display text-[14px] italic text-[#241b13]">
                    {selectedMarker.roman}. {selected.title}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-[#584737]">
                    {selected.blurb}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ---------------- Editorial Copy & Launch CTA ---------------- */}
        <div className="flex flex-col items-start">
          <p className="eyebrow">
            <span className="text-muted-foreground/70">04 — </span>Playground
          </p>

          <h2 id="playground-cta-title" className="mt-3 text-display-sm text-foreground">
            Or walk around a small 3D island instead.
          </h2>

          <p className="mt-4 max-w-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
            A tiny interactive map with five stops: projects, tools, design wins, awards, and a
            mailbox. Move around with WASD or touch.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-4 sm:mt-8">
            <Link
              href="/playground"
              className="group inline-flex h-12 items-center justify-center gap-2.5 rounded-full bg-lantern px-7 text-sm font-semibold text-primary-foreground transition-[transform,background-color] duration-200 ease-out-soft hover:-translate-y-0.5 hover:bg-lantern-deep active:translate-y-0 sm:text-base"
            >
              <Gamepad2
                aria-hidden
                size={18}
                className="transition-transform duration-200 group-hover:rotate-[-8deg]"
              />
              Enter 3D Playground
              <ArrowRight
                aria-hidden
                size={17}
                className="transition-transform duration-200 group-hover:translate-x-1"
              />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
