"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUp, ArrowUpRight, Check, Copy, MapPin, Mail } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { contact, extras, profile, socials, type SocialPlatform } from "@/data/portfolio";

const BRAND_ICONS: Partial<Record<SocialPlatform | "instagram", ReactNode>> = {
  github: (
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
  ),
  linkedin: (
    <path d="M0 1.15C0 .52.53 0 1.18 0h13.64C15.47 0 16 .52 16 1.15v13.7c0 .63-.53 1.15-1.18 1.15H1.18C.53 16 0 15.48 0 14.85V1.15Zm4.94 12.24V6.17H2.54v7.22h2.4ZM3.74 5.18c.84 0 1.36-.55 1.36-1.25-.02-.71-.52-1.25-1.34-1.25-.82 0-1.36.54-1.36 1.25 0 .7.52 1.25 1.32 1.25h.02Zm4.9 8.21V9.36c0-.22.02-.43.08-.59.18-.43.57-.88 1.23-.88.87 0 1.22.66 1.22 1.63v3.87h2.4V9.25c0-2.22-1.18-3.25-2.76-3.25-1.27 0-1.84.7-2.16 1.19v.03h-.02l.02-.03V6.17h-2.4c.03.68 0 7.22 0 7.22h2.4Z" />
  ),
  instagram: (
    <path d="M8 1.44c2.14 0 2.39 0 3.23.05.78.03 1.2.16 1.49.27.37.15.64.32.92.6.28.28.45.55.6.92.1.28.24.71.27 1.49.04.84.05 1.1.05 3.23s0 2.39-.05 3.23c-.03.78-.16 1.2-.27 1.49-.15.37-.32.64-.6.92a2.5 2.5 0 0 1-.92.6c-.28.1-.71.24-1.49.27-.84.04-1.1.05-3.23.05s-2.39 0-3.23-.05c-.78-.03-1.2-.16-1.49-.27a2.5 2.5 0 0 1-.92-.6 2.5 2.5 0 0 1-.6-.92c-.1-.28-.24-.71-.27-1.49C1.45 10.39 1.44 10.14 1.44 8s0-2.39.05-3.23c.03-.78.16-1.2.27-1.49.15-.37.32-.64.6-.92.28-.28.55-.45.92-.6.28-.1.71-.24 1.49-.27C5.61 1.45 5.86 1.44 8 1.44ZM8 0C5.83 0 5.56 0 4.7.05c-.85.04-1.43.17-1.94.37-.53.2-.97.48-1.42.92-.44.45-.72.89-.92 1.42-.2.51-.33 1.09-.37 1.94C0 5.56 0 5.83 0 8s0 2.44.05 3.3c.04.85.17 1.43.37 1.94.2.53.48.97.92 1.42.45.44.89.72 1.42.92.51.2 1.09.33 1.94.37C5.56 16 5.83 16 8 16s2.44 0 3.3-.05c.85-.04 1.43-.17 1.94-.37.53-.2.97-.48 1.42-.92.44-.45.72-.89.92-1.42.2-.51.33-1.09.37-1.94.04-.86.05-1.13.05-3.3s0-2.44-.05-3.3c-.04-.85-.17-1.43-.37-1.94a3.9 3.9 0 0 0-.92-1.42 3.9 3.9 0 0 0-1.42-.92c-.51-.2-1.09-.33-1.94-.37C10.44 0 10.17 0 8 0Zm0 3.9a4.1 4.1 0 1 0 0 8.2 4.1 4.1 0 0 0 0-8.2Zm0 6.77a2.67 2.67 0 1 1 0-5.34 2.67 2.67 0 0 1 0 5.34Zm4.27-7.9a.96.96 0 1 0 0 1.92.96.96 0 0 0 0-1.92Z" />
  ),
};

const PLATFORM_NAMES: Record<string, string> = { github: "GitHub", linkedin: "LinkedIn", instagram: "Instagram" };

const FOOTER_LINKS = [
  { label: "Home", href: "/" },
  { label: "About", href: "/#about" },
  { label: "Projects", href: "/projects" },
  { label: "Playground", href: "/playground" },
];

type CopyState = "idle" | "copied" | "manual";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers / insecure contexts: fall back to a hidden textarea.
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

/** Hanging hexagonal studio lantern matching HeroScene's 3D lantern silhouette and warm glow. */
function Lantern() {
  return (
    <div aria-hidden className="relative mx-auto flex w-24 flex-col items-center">
      <svg
        viewBox="0 0 96 144"
        className="h-24 w-20 origin-top animate-float-slow overflow-visible drop-shadow-[0_0_28px_rgba(255,165,70,0.55)] sm:h-32 sm:w-24"
        fill="none"
      >
        <defs>
          <linearGradient id="contact-lantern-glass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffd794" />
            <stop offset="48%" stopColor="#ffb45e" />
            <stop offset="100%" stopColor="#ff8a2b" />
          </linearGradient>
          <radialGradient id="contact-lantern-core" cx="50%" cy="48%" r="52%">
            <stop offset="0%" stopColor="#fff4d4" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#ffb45e" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ff8a2b" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Hanging cord */}
        <line x1="48" y1="0" x2="48" y2="54" stroke="#2b221d" strokeWidth="2.4" />

        {/* Arched hanging ring (matches HeroScene torus ring) */}
        <path
          d="M 41 64 A 7 7 0 0 1 55 64"
          stroke="#2b221d"
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        {/* Tapered dark hexagonal roof cap */}
        <polygon points="35,64 61,64 68,74 28,74" fill="#2b221d" />
        <polygon points="41,64 55,64 58,74 38,74" fill="#3a2f28" opacity="0.65" />

        {/* Glowing faceted hexagonal amber glass body */}
        <rect x="31" y="74" width="34" height="44" rx="2" fill="url(#contact-lantern-glass)" className="animate-flicker" />
        {/* Subtle 3D hexagonal facet shading */}
        <rect x="31" y="74" width="9" height="44" fill="#e87a24" opacity="0.28" />
        <rect x="56" y="74" width="9" height="44" fill="#e87a24" opacity="0.28" />
        <rect x="40" y="74" width="16" height="44" fill="url(#contact-lantern-core)" className="animate-flicker" />

        {/* Tapered dark bottom base */}
        <polygon points="28,118 68,118 63,127 33,127" fill="#2b221d" />
        <polygon points="38,118 58,118 55,127 41,127" fill="#3a2f28" opacity="0.55" />
      </svg>

      {/* Warm ambient studio halo behind the lantern */}
      <span className="lantern-halo absolute left-1/2 top-16 -z-10 h-64 w-64 -translate-x-1/2 opacity-90 animate-flicker" />
    </div>
  );
}

export default function ContactFooter() {
  const pathname = usePathname() ?? "/";
  const [copy, setCopy] = useState<CopyState>("idle");
  const emailRef = useRef<HTMLSpanElement>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Hide on full-screen interactive routes (the 3D gallery and playground).
  if (
    pathname === "/playground" ||
    pathname.startsWith("/playground/") ||
    pathname === "/projects" ||
    pathname.startsWith("/projects/")
  ) {
    return null;
  }

  const onCopy = async () => {
    window.clearTimeout(timer.current);
    if (await copyText(contact.email)) {
      setCopy("copied");
      timer.current = window.setTimeout(() => setCopy("idle"), 2200);
    } else {
      // Select the address so the visitor can press Ctrl/Cmd + C themselves.
      const range = document.createRange();
      if (emailRef.current) range.selectNodeContents(emailRef.current);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
      setCopy("manual");
    }
  };

  const links = socials.filter((s) => s.platform !== "email" && s.platform !== "phone" && s.platform !== "location");

  return (
    <footer
      id="contact"
      aria-labelledby="contact-title"
      className="relative isolate overflow-hidden bg-[linear-gradient(180deg,var(--background)_0%,#211913_55%,#1a1410_100%)]"
    >
      <div aria-hidden className="lantern-halo absolute left-1/2 top-0 -z-10 h-[30rem] w-[min(48rem,100%)] -translate-x-1/2 opacity-50" />

      <section className="container-editorial flex min-h-dvh flex-col items-center justify-center py-12 text-center md:min-h-0 md:pb-24 md:pt-6">
        <Lantern />

        <p className="eyebrow mt-5 sm:mt-8">Contact</p>
        <h2 id="contact-title" className="mx-auto mt-3 max-w-3xl font-display text-[1.7rem] leading-[1.1] text-foreground sm:mt-4 sm:text-display-sm">
          Say hi <span className="text-lantern-gradient italic">anytime.</span>
        </h2>
        <p className="mx-auto mt-3.5 max-w-xl text-xs leading-relaxed text-muted-foreground sm:mt-5 sm:text-base">{contact.intro}</p>

        {/* Email + copy (compact single row with icon-only copy button on mobile) */}
        <div className="mx-auto mt-7 flex w-full max-w-xl flex-row items-center gap-2 rounded-xl border border-foreground/12 bg-surface-sunken p-1.5 sm:mt-10 sm:p-2">
          <span className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-2 text-left sm:gap-3 sm:px-3">
            <Mail className="size-4 shrink-0 text-lantern" aria-hidden />
            <span ref={emailRef} className="truncate font-mono text-xs text-foreground sm:text-base">
              {contact.email}
            </span>
          </span>
          <button
            type="button"
            onClick={onCopy}
            aria-label={copy === "copied" ? "Email copied" : "Copy email address"}
            className={`inline-flex size-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:h-auto sm:w-auto sm:rounded-xl sm:px-5 sm:py-3 ${
              copy === "copied" ? "bg-moss text-cream" : "bg-primary text-primary-foreground hover:bg-lantern-deep"
            }`}
          >
            {copy === "copied" ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            <span className="hidden sm:inline">{copy === "copied" ? "Copied!" : "Copy Email"}</span>
          </button>
        </div>
        <p className="mt-3 min-h-5 text-sm text-muted-foreground" role="status" aria-live="polite">
          {copy === "copied" && "Email copied to your clipboard."}
          {copy === "manual" && "Couldn't copy automatically. The address is selected, so press Ctrl/Cmd + C."}
          {copy === "idle" && (
            <>
              or{" "}
              <a href={`mailto:${contact.email}`} className="text-foreground underline decoration-border underline-offset-4 hover:decoration-lantern hover:text-lantern">
                open it in your mail app
              </a>
            </>
          )}
        </p>

        {/* Socials */}
        <ul className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2.5 sm:mt-8 sm:gap-x-8" aria-label="Social links">
          {links.map((s) => (
            <li key={s.href}>
              <a
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-2 border-b border-transparent pb-1 text-xs text-foreground/85 transition-colors duration-200 hover:border-lantern hover:text-lantern focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:gap-2 sm:text-sm"
              >
                <svg viewBox="0 0 16 16" aria-hidden className="size-3.5 fill-current text-muted-foreground transition-colors group-hover:text-lantern sm:size-4">
                  {BRAND_ICONS[s.platform]}
                </svg>
                {PLATFORM_NAMES[s.platform] ?? s.label}
                <ArrowUpRight className="size-3.5 opacity-45 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>

        <p className="mx-auto mt-6 inline-flex items-center justify-center gap-1.5 text-xs text-muted-foreground sm:mt-8 sm:text-sm">
          <MapPin className="size-3.5 text-lantern sm:size-4" aria-hidden /> {contact.location}
        </p>
        <blockquote className="mx-auto mt-4 max-w-md font-display text-base italic text-foreground/70 sm:mt-6 sm:text-lg">
          &ldquo;{profile.quote}&rdquo;
        </blockquote>
      </section>

      {/* Bottom bar */}
      <div className="border-t border-border/70">
        <div className="container-editorial flex flex-col items-center gap-4 pb-24 pt-6 text-sm text-muted-foreground md:flex-row md:justify-between md:gap-5 md:py-6">
          <p className="font-mono text-xs text-foreground/80">{profile.logoText}</p>
          <nav aria-label="Footer">
            <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2">
              {FOOTER_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-lantern">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center gap-4">
            <p className="text-xs">
              {extras.copyright} {extras.footerCredit}
            </p>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              aria-label="Back to top"
              className="grid size-9 place-items-center rounded-full border border-border text-foreground transition-colors hover:border-lantern hover:text-lantern"
            >
              <ArrowUp className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
