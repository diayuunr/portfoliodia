"use client";

import Link from "next/link";
import { useState } from "react";
import { Play } from "lucide-react";
import { LANDMARKS, type Landmark } from "@/components/playground/landmarks";

/**
 * Home-page CTA section styled after a classic Roblox Experience page card:
 * bright blocky-island thumbnail with studded grass, SpawnLocation pad & R6 avatar,
 * interactive 5-badge preview strip, and the signature Roblox green Play button.
 */
export default function PlaygroundCta() {
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const selected: Landmark = LANDMARKS[selectedIndex] ?? LANDMARKS[0];

  return (
    <section
      id="playground"
      aria-labelledby="playground-cta-title"
      className="relative isolate flex min-h-dvh flex-col justify-center overflow-hidden py-16 lg:min-h-0 lg:py-20"
    >
      <div className="container-editorial grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] lg:gap-12">
        {/* ---------------- Roblox Experience Preview Card ---------------- */}
        <div className="mx-auto w-full max-w-[440px] overflow-hidden rounded-xl border border-white/12 bg-[#1c1e21] shadow-[0_18px_40px_-16px_rgba(0,0,0,0.72)]">
          {/* Vibrant Roblox-style blocky island game thumbnail */}
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#6cb8ff]">
            <svg
              viewBox="0 0 480 300"
              className="h-full w-full"
              role="img"
              aria-label="Roblox-style blocky island thumbnail with studded grass, spawn pad, trees and blocky avatar"
            >
              <defs>
                <linearGradient id="rbx-sky" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4da3ff" />
                  <stop offset="68%" stopColor="#93d1ff" />
                  <stop offset="100%" stopColor="#d9f0ff" />
                </linearGradient>
                <pattern id="rbx-studs" width="16" height="10" patternUnits="userSpaceOnUse">
                  <ellipse cx="8" cy="5" rx="4.2" ry="2.2" fill="#3d933a" opacity="0.45" />
                  <ellipse cx="8" cy="4.2" rx="3.4" ry="1.6" fill="#68c963" opacity="0.55" />
                </pattern>
              </defs>

              {/* Bright daytime Roblox sky */}
              <rect width="480" height="300" fill="url(#rbx-sky)" />

              {/* Classic blocky white Roblox clouds */}
              <g fill="#ffffff" opacity="0.92">
                <rect x="44" y="34" width="66" height="18" rx="2" />
                <rect x="60" y="22" width="36" height="14" rx="2" />
                <rect x="336" y="46" width="84" height="20" rx="2" />
                <rect x="356" y="32" width="44" height="16" rx="2" />
                <rect x="198" y="24" width="52" height="14" rx="2" opacity="0.75" />
              </g>

              {/* Floating blocky island cliff base */}
              <polygon points="62,196 418,196 392,248 88,248" fill="#7c563a" />
              <polygon points="88,248 392,248 352,282 128,282" fill="#5e402b" />

              {/* Studded vibrant Roblox green baseplate */}
              <polygon points="48,176 432,176 418,200 62,200" fill="#4eb34a" />
              <polygon points="48,176 432,176 418,200 62,200" fill="url(#rbx-studs)" />
              <rect x="62" y="196" width="356" height="8" fill="#3c8e39" />

              {/* Blocky Roblox trees (left & right) */}
              <g>
                <rect x="92" y="128" width="14" height="52" fill="#7c4f30" />
                <rect x="74" y="96" width="50" height="36" fill="#3c9b41" />
                <rect x="82" y="76" width="34" height="24" fill="#4fb553" />

                <rect x="372" y="120" width="16" height="60" fill="#7c4f30" />
                <rect x="350" y="84" width="60" height="40" fill="#3c9b41" />
                <rect x="360" y="64" width="40" height="24" fill="#4fb553" />
              </g>

              {/* 5 glowing landmark blocks in background */}
              {LANDMARKS.map((l, idx) => {
                const bx = 136 + idx * 52;
                const isSel = idx === selectedIndex;
                return (
                  <g key={l.id} opacity={isSel ? 1 : 0.78}>
                    <rect
                      x={bx - 11}
                      y={isSel ? 142 : 148}
                      width="22"
                      height={isSel ? 34 : 28}
                      fill={l.color}
                      stroke="#1c1e21"
                      strokeWidth="1.5"
                    />
                    <rect x={bx - 7} y={isSel ? 146 : 152} width="14" height="5" fill="#ffffff" opacity="0.35" />
                  </g>
                );
              })}

              {/* Classic grey Roblox SpawnLocation pad in center */}
              <polygon points="196,178 284,178 294,192 186,192" fill="#9ea4ab" stroke="#5b6168" strokeWidth="1.5" />
              <ellipse cx="240" cy="185" rx="22" ry="4.5" fill="none" stroke="#ffffff" strokeWidth="2.2" />
              <circle cx="240" cy="185" r="3.5" fill="#ffffff" />

              {/* Diayu's Custom Roblox Avatar (Burgundy Beret, Silver-Burgundy Hair, Crop Top, Wide Baggy Jeans) */}
              <g transform="translate(240, 118)">
                {/* Wide A-line charcoal baggy jeans */}
                <polygon points="-11,36 -1,36 -2,64 -15,64" fill="#272930" stroke="#18191e" strokeWidth="1.2" />
                <polygon points="1,36 11,36 15,64 2,64" fill="#272930" stroke="#18191e" strokeWidth="1.2" />
                {/* Subtle knee straps & burgundy accent */}
                <line x1="-13" y1="50" x2="-2" y2="50" stroke="#4a4e5c" strokeWidth="2.5" />
                <line x1="2" y1="52" x2="13" y2="52" stroke="#4a4e5c" strokeWidth="2.5" />
                <rect x="4" y="45" width="5" height="12" fill="#6b202d" opacity="0.75" />
                {/* Fair midriff & shoulders */}
                <rect x="-10" y="12" width="20" height="24" fill="#f2d3be" />
                {/* Deep burgundy ruffled crop top */}
                <rect x="-11" y="14" width="22" height="18" rx="1.5" fill="#5c1a25" stroke="#3c1018" strokeWidth="1" />
                {/* Slim fair arms */}
                <rect x="-17" y="13" width="6" height="23" rx="2" fill="#f2d3be" stroke="#c8a58e" strokeWidth="0.9" />
                <rect x="11" y="13" width="6" height="23" rx="2" fill="#f2d3be" stroke="#c8a58e" strokeWidth="0.9" />
                {/* Long silver-white to burgundy ombre hair strands */}
                <path d="M -13 -8 L -18 39 L -10 39 L -9 -4 Z" fill="#5e1b27" />
                <path d="M -13 -8 L -16 14 L -10 14 L -9 -4 Z" fill="#ebe4e8" />
                <path d="M 13 -8 L 18 39 L 10 39 L 9 -4 Z" fill="#5e1b27" />
                <path d="M 13 -8 L 16 14 L 10 14 L 9 -4 Z" fill="#ebe4e8" />
                {/* Expressive chibi head + bangs + anime eyes */}
                <rect x="-12" y="-13" width="24" height="23" rx="6" fill="#f2d3be" stroke="#c8a58e" strokeWidth="0.9" />
                <path d="M -12 -6 Q -6 -13, 0 -7 Q 6 -13, 12 -6 L 12 -13 L -12 -13 Z" fill="#ebe4e8" />
                <ellipse cx="-5" cy="-1" rx="3" ry="2.4" fill="#2c313b" />
                <ellipse cx="5" cy="-1" rx="3" ry="2.4" fill="#2c313b" />
                <circle cx="-5.8" cy="-1.8" r="0.9" fill="#ffffff" />
                <circle cx="4.2" cy="-1.8" r="0.9" fill="#ffffff" />
                <ellipse cx="-7" cy="3" rx="2.8" ry="1.4" fill="#e58d8d" opacity="0.45" />
                <ellipse cx="7" cy="3" rx="2.8" ry="1.4" fill="#e58d8d" opacity="0.45" />
                {/* Puffed burgundy beret + side heart charm */}
                <ellipse cx="0" cy="-16" rx="16" ry="8.5" fill="#5f1d28" stroke="#3c1018" strokeWidth="1.2" />
                <rect x="-13" y="-12" width="26" height="3.5" rx="1.5" fill="#3c1018" />
                <circle cx="-13" cy="-14" r="2.6" fill="#2b1216" stroke="#e8cfd4" strokeWidth="0.8" />
              </g>
            </svg>

            {/* Top-left subtle Roblox-style tag */}
            <span className="absolute left-3 top-3 rounded-md bg-[#191b1d]/80 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-white backdrop-blur-sm">
              3D Studio Obby
            </span>
          </div>

          {/* Interactive 5-Badge Landmark Selector Strip */}
          <div className="p-4">
            <div className="flex flex-wrap gap-1.5">
              {LANDMARKS.map((landmark, idx) => {
                const isSel = idx === selectedIndex;
                return (
                  <button
                    key={landmark.id}
                    type="button"
                    onClick={() => setSelectedIndex(idx)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    aria-pressed={isSel}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[10px] font-medium transition-colors ${
                      isSel
                        ? "border-white/30 bg-[#2b2e33] text-white"
                        : "border-white/10 bg-[#232529] text-white/65 hover:border-white/25 hover:text-white"
                    }`}
                  >
                    <span
                      aria-hidden
                      className="size-2 rounded-[2px]"
                      style={{ backgroundColor: landmark.color }}
                    />
                    {landmark.name}
                  </button>
                );
              })}
            </div>

            {/* Fixed-height badge preview note so card never shifts */}
            <div className="mt-3 flex h-[64px] flex-col justify-center overflow-hidden rounded-lg bg-[#232529] px-3.5 py-2.5">
              <p className="truncate text-xs font-semibold text-white">
                {selected.title}
              </p>
              <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-white/65">
                {selected.blurb}
              </p>
            </div>
          </div>
        </div>

        {/* ---------------- Roblox-Inspired Copy & Signature Green Play CTA ---------------- */}
        <div className="mx-auto flex max-w-lg flex-col items-center text-center lg:mx-0 lg:max-w-none lg:items-start lg:text-left">
          <p className="eyebrow">
            Playground
          </p>

          <h2 id="playground-cta-title" className="mt-3 text-display-sm text-foreground">
            Diayu&apos;s Mini <span className="text-lantern-gradient italic">Roblox-Style</span> World.
          </h2>

          <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted-foreground sm:text-base">
            Since I love playing Roblox, I turned my portfolio into a tiny blocky 3D island you can
            actually walk and jump around. Spawn at the plaza and collect all five badges.
          </p>

          {/* Compact Roblox-style game info strip */}
          <dl className="mt-5 grid w-full max-w-md grid-cols-3 gap-3 border-y border-border/70 py-3">
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Genre</dt>
              <dd className="mt-0.5 text-sm font-semibold text-foreground">Studio World</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Badges</dt>
              <dd className="mt-0.5 text-sm font-semibold text-foreground">5 Landmarks</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Controls</dt>
              <dd className="mt-0.5 text-sm font-semibold text-foreground">WASD / Jump</dd>
            </div>
          </dl>

          {/* Signature Roblox Green Play Button */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
            <Link
              href="/playground"
              className="group inline-flex h-12 min-w-[210px] items-center justify-center gap-2.5 rounded-xl bg-[#00b06f] px-7 text-base font-bold text-white shadow-[0_6px_0_#007d4f,0_12px_24px_-8px_rgba(0,176,111,0.5)] transition-all duration-150 hover:bg-[#00c27a] active:translate-y-1 active:shadow-[0_2px_0_#007d4f] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#00b06f]"
            >
              <Play aria-hidden className="size-5 fill-current" />
              Play Experience
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
