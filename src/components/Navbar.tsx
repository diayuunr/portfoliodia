"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, type MouseEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, FolderKanban, Gamepad2, Home, Mail, Menu, User, X, type LucideIcon } from "lucide-react";
import { profile } from "@/data/portfolio";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { label: "Home", href: "/", icon: Home },
  { label: "About", href: "/#about", icon: User },
  { label: "Projects", href: "/#gallery", icon: FolderKanban },
  { label: "Moments", href: "/#moments", icon: Camera },
  { label: "Playground", href: "/#playground", icon: Gamepad2 },
  { label: "Contact", href: "/#contact", icon: Mail },
];

/** Fixed desktop item geometry (h-10 = 40px, gap-1 = 4px) for smooth curve-outside gliding. */
const ITEM_HEIGHT = 40;
const ITEM_STEP = 44;

/** Home-page sections mapped in document order to their corresponding nav item href. */
const HOME_SECTIONS: ReadonlyArray<{ id: string; href: string }> = [
  { id: "about", href: "/#about" },
  { id: "gallery", href: "/#gallery" },
  { id: "moments", href: "/#moments" },
  { id: "playground", href: "/#playground" },
  { id: "contact", href: "/#contact" },
];

/**
 * Determines whether a navigation item should be highlighted as active.
 * On the home route (`/`), uses the scroll-spied `activeHomeHref`; on sub-pages
 * like `/projects`, highlights the corresponding section item (`/#gallery`).
 *
 * @param pathname - Current Next.js pathname
 * @param href - Target href of the navigation item
 * @param activeHomeHref - Currently scroll-spied section href on `/`
 * @returns `true` if the item represents the active route or section
 */
function isActive(pathname: string, href: string, activeHomeHref: string): boolean {
  if (pathname === "/") return href === activeHomeHref;
  if ((pathname === "/projects" || pathname.startsWith("/projects/")) && href === "/#gallery") {
    return true;
  }
  if ((pathname === "/playground" || pathname.startsWith("/playground/")) && href === "/#playground") {
    return true;
  }
  return false;
}

/**
 * Scrolls the viewport to either the top of the page (`id === null`) or a
 * target section by DOM id, accounting for the mobile fixed top header.
 *
 * @param id - Target element id without `#`, or `null` to scroll to top
 * @param reducedMotion - Whether the user prefers reduced motion
 */
function scrollToTarget(id: string | null, reducedMotion: boolean): void {
  const behavior: ScrollBehavior = reducedMotion ? "auto" : "smooth";
  if (!id) {
    window.scrollTo({ top: 0, behavior });
    return;
  }
  const el = document.getElementById(id);
  if (!el) return;

  const isMobile = window.innerWidth < 768;
  // Full-viewport sections (about, gallery) include their own top spacing; other sections clear mobile h-nav.
  const topOffset = isMobile && id !== "about" && id !== "gallery" ? 72 : 0;
  const targetTop = Math.max(0, el.getBoundingClientRect().top + window.scrollY - topOffset);
  window.scrollTo({ top: targetTop, behavior });
}
/**
 * Computes normalized vertical scroll progress in the range `[0, 1]`.
 *
 * @returns Clamped scroll ratio between 0 and 1
 */
function getScrollProgress(): number {
  if (typeof window === "undefined") return 0;
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  if (maxScroll <= 0) return 0;
  return Math.min(1, Math.max(0, window.scrollY / maxScroll));
}

/**
 * Hybrid responsive navigation:
 *
 * - **Desktop/Tablet (`md:`+):** Floating Left Vertical Dock featuring a seamless
 *   **liquid curve-outside (inverted border-radius) active tab** that glides smoothly
 *   along the right amber spine with concave top & bottom liquid fillets whenever
 *   the active link changes.
 * - **Mobile (`< md`):** Preserves the classic top horizontal navbar with brand handle
 *   and hamburger menu dropdown.
 * - Automatically hidden on `/playground` (full-screen interactive world).
 */
export default function Navbar() {
  const pathname = usePathname() ?? "/";
  const reducedMotion = usePrefersReducedMotion();

  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [activeHomeHref, setActiveHomeHref] = useState<string>("/");
  const [hoveredHref, setHoveredHref] = useState<string | null>(null);
  const [scrollProgress, setScrollProgress] = useState<number>(0);

  // Scroll-spy for home sections + scrolled header state + scroll progress percentage.
  useEffect(() => {
    const updateScrollState = () => {
      try {
        setScrolled(window.scrollY > 12);
        setScrollProgress(getScrollProgress());

        if (pathname !== "/") return;

        const nearBottom =
          window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
        if (nearBottom && document.getElementById("contact")) {
          setActiveHomeHref("/#contact");
          return;
        }

        const probeY = window.innerHeight * 0.38;
        let current = "/";
        for (const section of HOME_SECTIONS) {
          const el = document.getElementById(section.id);
          if (!el) continue;
          if (el.getBoundingClientRect().top <= probeY) {
            current = section.href;
          }
        }
        setActiveHomeHref(current);
      } catch (error) {
        console.warn("[Navbar] Failed to update scroll state:", error);
      }
    };

    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [pathname]);

  // Close the mobile menu on route change and on Escape.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Smoothly scroll to in-page hash targets (e.g. /#about) when arriving on home from another route.
  useEffect(() => {
    if (pathname !== "/" || !window.location.hash) return;
    const id = window.location.hash.slice(1);
    if (!id) return;
    const timer = window.setTimeout(() => {
      scrollToTarget(id, reducedMotion);
    }, 100);
    return () => window.clearTimeout(timer);
  }, [pathname, reducedMotion]);

  /** Handles hash and Home top-scroll navigation cleanly on both desktop and mobile. */
  const handleNavClick = useCallback(
    (e: MouseEvent<HTMLAnchorElement>, href: string) => {
      const wasMenuOpen = open;

      if (href === "/" && pathname === "/") {
        e.preventDefault();
        e.currentTarget.blur();
        setOpen(false);
        setActiveHomeHref("/");
        if (window.location.hash) window.history.replaceState(null, "", "/");

        if (wasMenuOpen) {
          window.setTimeout(() => scrollToTarget(null, reducedMotion), 60);
        } else {
          scrollToTarget(null, reducedMotion);
        }
      } else if (href.startsWith("/#") && pathname === "/") {
        const id = href.slice(2);
        const target = id ? document.getElementById(id) : null;
        if (target) {
          e.preventDefault();
          e.currentTarget.blur();
          setOpen(false);
          setActiveHomeHref(href);
          window.history.replaceState(null, "", `/#${id}`);

          if (wasMenuOpen) {
            window.setTimeout(() => scrollToTarget(id, reducedMotion), 60);
          } else {
            scrollToTarget(id, reducedMotion);
          }
        }
      } else {
        setOpen(false);
      }
    },
    [open, pathname, reducedMotion],
  );

  // The playground is full-screen with its own "Exit to Portfolio" button.
  if (pathname === "/playground" || pathname.startsWith("/playground/")) return null;

  const isProjectsRoute = pathname === "/projects" || pathname.startsWith("/projects/");
  const activeIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) => isActive(pathname, item.href, activeHomeHref)),
  );
  const activeItem = NAV_ITEMS[activeIndex] ?? NAV_ITEMS[0];
  const activeY = activeIndex * ITEM_STEP;

  const liquidSpring = reducedMotion
    ? { duration: 0.01 }
    : { type: "spring" as const, stiffness: 260, damping: 24, mass: 0.85 };

  const hoverSpring = reducedMotion
    ? { duration: 0.01 }
    : { type: "spring" as const, stiffness: 340, damping: 28, mass: 0.7 };

  const expandSpring = reducedMotion
    ? { duration: 0.01 }
    : { type: "spring" as const, stiffness: 320, damping: 28, mass: 0.75 };

  return (
    <>
      {/* ===================================================================== */}
      {/*  DESKTOP & TABLET: Slim Left Icon Rail -> Expands Smoothly on Hover   */}
      {/* ===================================================================== */}
      <motion.aside
        aria-label="Primary navigation dock"
        initial={reducedMotion ? false : { opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0, width: expanded ? 156 : 56 }}
        transition={{
          opacity: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
          x: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
          width: expandSpring,
        }}
        onMouseEnter={() => setExpanded(true)}
        onMouseLeave={() => {
          setExpanded(false);
          setHoveredHref(null);
        }}
        onFocus={() => setExpanded(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setExpanded(false);
            setHoveredHref(null);
          }
        }}
        className="fixed left-2.5 top-1/2 z-nav hidden -translate-y-1/2 md:block"
      >
        <div
          className={`relative overflow-hidden rounded-lg border shadow-lifted transition-colors duration-300 ${
            isProjectsRoute
              ? "border-lantern/25 bg-[#161210]/94 backdrop-blur-xl"
              : "glass-warm border-lantern/25"
          }`}
        >
          {/* Subtle top-left warm lantern rim highlight */}
          <div
            aria-hidden
            className="pointer-events-none absolute -left-8 -top-8 h-24 w-24 rounded-full bg-lantern/20 blur-2xl"
          />

          {/* Brand Header (fixed height so expanding never shifts vertical layout) */}
          <div className="relative flex h-[52px] items-center border-b border-border/80 pl-2 pr-2">
            <Link
              href="/"
              onClick={(e) => handleNavClick(e, "/")}
              aria-label={`${profile.fullName}, home`}
              className="group flex w-full items-center text-foreground transition-colors hover:text-lantern"
            >
              {/* Collapsed monogram pinned cleanly in the slim rail */}
              <span
                aria-hidden={expanded}
                className={`flex w-9 shrink-0 items-center justify-center font-display text-lg leading-none text-lantern transition-opacity duration-200 ${
                  expanded ? "opacity-0" : "opacity-100"
                }`}
              >
                d.
              </span>
              {/* Expanded full handle + subtle kicker */}
              <span
                className={`absolute left-3.5 flex flex-col whitespace-nowrap transition-[opacity,transform] duration-200 ${
                  expanded ? "translate-x-0 opacity-100" : "pointer-events-none -translate-x-1 opacity-0"
                }`}
              >
                <span className="font-display text-[1.02rem] leading-none tracking-tight">
                  {profile.handle}
                </span>
                <span className="mt-1 font-mono text-[9px] uppercase tracking-[0.22em] text-muted-foreground/80">
                  Navigate
                </span>
              </span>
            </Link>
          </div>

          {/* Navigation Track with Liquid Curve-Outside Active Tab */}
          <nav aria-label="Main" className="relative py-4 pl-2 pr-1">
            {/* Continuous right-edge amber liquid spine that the active tab curves out from */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 right-0 w-[4px] bg-lantern shadow-[-2px_0_14px_var(--lantern-glow)]"
            />

            {/* Sliding Active Indicator with Concave Top & Bottom Curve-Outside Fillets */}
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-4 bottom-4 pl-2 pr-[4px]">
              <motion.div
                animate={{ y: activeY }}
                transition={liquidSpring}
                className="relative w-full"
                style={{ height: ITEM_HEIGHT }}
              >
                {/* Top-right concave liquid curve-outside fillet */}
                <motion.svg
                  key={`curve-top-${activeIndex}`}
                  viewBox="0 0 16 17"
                  width="16"
                  height="17"
                  initial={false}
                  animate={reducedMotion ? undefined : { scaleY: [1, 1.32, 0.92, 1] }}
                  transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                  style={{ transformOrigin: "bottom right" }}
                  className="pointer-events-none absolute -top-4 right-0 block"
                >
                  <path d="M 16 0 A 16 16 0 0 1 0 16 L 0 17 L 16 17 Z" fill="var(--lantern)" />
                </motion.svg>

                {/* Active orange/amber tab body (reduced left rounding: rounded-l-lg, seamless right edge) */}
                <div className="h-full w-full rounded-l-lg bg-lantern shadow-[-6px_0_20px_-6px_var(--lantern-glow)]" />

                {/* Bottom-right concave liquid curve-outside fillet */}
                <motion.svg
                  key={`curve-bottom-${activeIndex}`}
                  viewBox="0 0 16 17"
                  width="16"
                  height="17"
                  initial={false}
                  animate={reducedMotion ? undefined : { scaleY: [1, 1.32, 0.92, 1] }}
                  transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                  style={{ transformOrigin: "top right" }}
                  className="pointer-events-none absolute -bottom-4 right-0 block"
                >
                  <path d="M 0 0 L 0 1 A 16 16 0 0 1 16 17 L 16 0 Z" fill="var(--lantern)" />
                </motion.svg>
              </motion.div>
            </div>

            {/* Foreground Interactive Links (fixed icon slot prevents any horizontal jitter) */}
            <ul className="relative z-10 flex flex-col gap-1 pr-1">
              {NAV_ITEMS.map((item) => {
                const active = isActive(pathname, item.href, activeHomeHref);
                const hovered = hoveredHref === item.href;
                const Icon = item.icon;
                return (
                  <li key={item.href} className="relative">
                    {hovered && !active && (
                      <motion.span
                        layoutId="nav-hover-highlight"
                        transition={hoverSpring}
                        aria-hidden
                        className="pointer-events-none absolute inset-0 rounded-lg bg-foreground/8 ring-1 ring-lantern/25"
                      />
                    )}
                    <Link
                      href={item.href}
                      onClick={(e) => handleNavClick(e, item.href)}
                      onMouseEnter={() => setHoveredHref(item.href)}
                      onFocus={() => setHoveredHref(item.href)}
                      onBlur={() => setHoveredHref(null)}
                      aria-current={active ? "page" : undefined}
                      aria-label={item.label}
                      className={`group relative flex h-10 items-center rounded-l-lg text-[13px] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lantern ${
                        active
                          ? "font-semibold text-primary-foreground"
                          : "font-medium text-foreground/80 hover:text-foreground"
                      }`}
                    >
                      <span className="flex w-9 shrink-0 items-center justify-center">
                        <Icon
                          aria-hidden
                          size={16}
                          strokeWidth={active ? 2.1 : 1.75}
                          className={`transition-transform duration-200 group-hover:scale-110 ${
                            active ? "text-primary-foreground" : "text-lantern/85"
                          }`}
                        />
                      </span>
                      <span
                        className={`whitespace-nowrap pr-2 transition-[opacity,transform] duration-200 ${
                          expanded ? "translate-x-0 opacity-100" : "pointer-events-none -translate-x-1 opacity-0"
                        }`}
                      >
                        {item.label}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Compact Scroll Percentage Footer */}
          <div className="relative flex h-9 items-center border-t border-border/70 px-2 font-mono text-[10px] text-muted-foreground/80">
            <span
              className={`truncate pl-1.5 transition-opacity duration-200 ${
                expanded ? "opacity-100" : "opacity-0"
              }`}
            >
              {activeItem.label}
            </span>
            <span
              aria-hidden
              className={`tabular-nums text-lantern/90 transition-all duration-200 ${
                expanded ? "ml-auto pr-1.5" : "absolute inset-x-0 text-center"
              }`}
            >
              {String(Math.round(scrollProgress * 100)).padStart(2, "0")}%
            </span>
          </div>
        </div>
      </motion.aside>

      {/* ===================================================================== */}
      {/*  MOBILE: Preserved Original Top Horizontal Header + Hamburger Menu    */}
      {/* ===================================================================== */}
      <header
        className={`fixed inset-x-0 top-0 z-nav transition-[background-color,border-color,box-shadow] duration-300 ease-out-soft md:hidden ${
          isProjectsRoute
            ? "border-b border-white/10 bg-[#161210]/92 shadow-soft backdrop-blur-md"
            : scrolled || open
              ? "glass-warm border-b shadow-soft"
              : "border-b border-transparent bg-transparent"
        }`}
      >
        <nav aria-label="Main mobile" className="container-editorial flex h-nav items-center justify-between">
          <Link
            href="/"
            onClick={(e) => handleNavClick(e, "/")}
            className="group flex items-center gap-2.5 font-display text-lg tracking-tight text-foreground"
            aria-label={`${profile.fullName}, home`}
          >
            <span
              aria-hidden
              className="h-2 w-2 rounded-full bg-lantern shadow-lantern animate-flicker transition-transform duration-300 group-hover:scale-125"
            />
            <span>{profile.handle}</span>
          </Link>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            className="-mr-2 rounded-full p-2 text-foreground transition-colors hover:bg-surface-raised"
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </nav>

        <AnimatePresence>
          {open && (
            <motion.div
              id="mobile-nav"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden border-t"
            >
              <ul className="container-editorial flex flex-col py-4">
                {NAV_ITEMS.map((item, i) => {
                  const active = isActive(pathname, item.href, activeHomeHref);
                  const isPlayground = item.href === "/#playground";
                  const Icon = item.icon;
                  return (
                    <motion.li
                      key={item.href}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.04 * i }}
                    >
                      <Link
                        href={item.href}
                        onClick={(e) => handleNavClick(e, item.href)}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center justify-between border-b border-border/60 py-4 font-display text-2xl ${
                          active ? "text-lantern" : "text-foreground"
                        }`}
                      >
                        {item.label}
                        {isPlayground && (
                          <Icon aria-hidden size={20} strokeWidth={1.5} className="text-lantern/70" />
                        )}
                      </Link>
                    </motion.li>
                  );
                })}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
    </>
  );
}
