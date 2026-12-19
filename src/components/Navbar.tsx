"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type MouseEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Gamepad2, Menu, X, type LucideIcon } from "lucide-react";
import { profile } from "@/data/portfolio";

interface NavItem {
  label: string;
  href: string;
  icon?: LucideIcon;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { label: "Home", href: "/" },
  { label: "About", href: "/#about" },
  { label: "Projects", href: "/projects" },
  { label: "Playground", href: "/playground", icon: Gamepad2 },
  { label: "Contact", href: "/#contact" },
];

/** Home-page sections mapped in document order to their corresponding nav item href. */
const HOME_SECTIONS: ReadonlyArray<{ id: string; href: string }> = [
  { id: "about", href: "/#about" },
  { id: "gallery", href: "/projects" },
  { id: "contact", href: "/#contact" },
];

/**
 * Determines whether a navigation item should be highlighted as active.
 * On the home route (`/`), uses the scroll-spied `activeHomeHref`; on other
 * routes, matches by pathname.
 */
function isActive(pathname: string, href: string, activeHomeHref: string): boolean {
  if (pathname === "/") return href === activeHomeHref;
  if (href.includes("#")) return false;
  if (href === "/") return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function Navbar() {
  const pathname = usePathname() ?? "/";
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeHomeHref, setActiveHomeHref] = useState<string>("/");

  useEffect(() => {
    const updateScrollState = () => {
      setScrolled(window.scrollY > 12);

      if (pathname !== "/") return;

      // Always highlight Contact when the visitor reaches the bottom of the page.
      const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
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
    };

    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [pathname]);

  // Close the mobile menu on navigation and on Escape.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Smoothly scroll to in-page hash targets (e.g. /#about) when arriving on home from another route.
  useEffect(() => {
    if (pathname !== "/" || !window.location.hash) return;
    const id = window.location.hash.slice(1);
    const el = document.getElementById(id);
    if (!el) return;
    const raf = requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => cancelAnimationFrame(raf);
  }, [pathname]);

  /** Handles hash and Home top-scroll navigation cleanly on the home page. */
  const handleNavClick = (e: MouseEvent<HTMLAnchorElement>, href: string) => {
    if (href === "/" && pathname === "/") {
      e.preventDefault();
      setOpen(false);
      setActiveHomeHref("/");
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (window.location.hash) window.history.replaceState(null, "", "/");
    } else if (href.startsWith("/#") && pathname === "/") {
      const id = href.slice(2);
      const target = document.getElementById(id);
      if (target) {
        e.preventDefault();
        setOpen(false);
        setActiveHomeHref(href);
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        window.history.replaceState(null, "", `/#${id}`);
      }
    } else {
      setOpen(false);
    }
  };

  // The playground is full-screen with its own "Exit to Portfolio" button.
  if (pathname === "/playground" || pathname.startsWith("/playground/")) return null;

  const isProjectsRoute = pathname === "/projects" || pathname.startsWith("/projects/");

  return (
    <header
      className={`fixed inset-x-0 top-0 z-nav transition-[background-color,border-color,box-shadow] duration-300 ease-out-soft ${
        isProjectsRoute
          ? "border-b border-white/10 bg-[#161210]/92 shadow-soft backdrop-blur-md"
          : scrolled || open
            ? "glass-warm border-b shadow-soft"
            : "border-b border-transparent bg-transparent"
      }`}
    >
      <nav aria-label="Main" className="container-editorial flex h-nav items-center justify-between">
        <Link
          href="/"
          className="group flex items-center gap-2.5 font-display text-lg tracking-tight text-foreground"
          aria-label={`${profile.fullName}, home`}
        >
          <span
            aria-hidden
            className="h-2 w-2 rounded-full bg-lantern shadow-lantern animate-flicker transition-transform duration-300 group-hover:scale-125"
          />
          <span>{profile.handle}</span>
        </Link>

        {/* Desktop */}
        <ul className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href, activeHomeHref);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item.href)}
                  aria-current={active ? "page" : undefined}
                  className={`relative isolate flex items-center gap-1.5 rounded-full px-4 py-2 text-sm transition-colors duration-200 ${
                    active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-active-pill"
                      className="absolute inset-0 -z-10 rounded-full bg-surface-raised ring-1 ring-border"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    />
                  )}
                  {Icon && <Icon aria-hidden size={15} strokeWidth={1.75} className="text-lantern/80" />}
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Mobile toggle */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          className="-mr-2 rounded-full p-2 text-foreground transition-colors hover:bg-surface-raised md:hidden"
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </nav>

      {/* Mobile menu */}
      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-nav"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t md:hidden"
          >
            <ul className="container-editorial flex flex-col py-4">
              {NAV_ITEMS.map((item, i) => {
                const active = isActive(pathname, item.href, activeHomeHref);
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
                      {Icon && <Icon aria-hidden size={20} strokeWidth={1.5} className="text-lantern/70" />}
                    </Link>
                  </motion.li>
                );
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
