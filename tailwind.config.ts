import type { Config } from "tailwindcss";

/**
 * "Cozy studio" design system.
 *
 * Every color is a CSS variable defined in src/app/globals.css, so the dark
 * "evening studio" theme and the light "warm cream" theme swap without touching
 * class names. Opacity modifiers (e.g. bg-lantern/20) work because Tailwind v4
 * mixes arbitrary color values with color-mix().
 *
 * Loaded from globals.css via `@config "../../tailwind.config.ts";`.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: "1.5rem", md: "2.5rem", lg: "4rem" },
      screens: { "2xl": "1240px" },
    },
    extend: {
      colors: {
        // Semantic surface tokens
        background: "var(--background)",
        foreground: "var(--foreground)",
        surface: {
          DEFAULT: "var(--surface)",
          raised: "var(--surface-raised)",
          sunken: "var(--surface-sunken)",
        },
        muted: {
          DEFAULT: "var(--muted)",
          foreground: "var(--muted-foreground)",
        },
        border: "var(--border)",
        ring: "var(--ring)",
        primary: {
          DEFAULT: "var(--primary)",
          foreground: "var(--primary-foreground)",
        },
        accent: {
          DEFAULT: "var(--accent)",
          foreground: "var(--accent-foreground)",
        },

        // Named palette: lantern light and earth tones
        lantern: {
          DEFAULT: "var(--lantern)",
          glow: "var(--lantern-glow)",
          deep: "var(--lantern-deep)",
        },
        ember: "var(--ember)",
        terracotta: "var(--terracotta)",
        clay: "var(--clay)",
        moss: "var(--moss)",
        sage: "var(--sage)",
        cream: "var(--cream)",
        parchment: "var(--parchment)",
        charcoal: "var(--charcoal)",
        slate: "var(--slate)",
        ink: "var(--ink)",
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "Cambria", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      fontSize: {
        eyebrow: ["0.75rem", { lineHeight: "1rem", letterSpacing: "0.18em" }],
        "display-sm": ["clamp(2.25rem, 4vw, 3rem)", { lineHeight: "1.08", letterSpacing: "-0.02em" }],
        "display-md": ["clamp(2.75rem, 6vw, 4.5rem)", { lineHeight: "1.04", letterSpacing: "-0.025em" }],
        "display-lg": ["clamp(3.25rem, 9vw, 7rem)", { lineHeight: "0.98", letterSpacing: "-0.03em" }],
      },
      spacing: {
        section: "clamp(6rem, 12vw, 10rem)",
        gutter: "clamp(1.5rem, 4vw, 4rem)",
        nav: "4.5rem",
      },
      maxWidth: {
        prose: "65ch",
        editorial: "1240px",
      },
      borderRadius: {
        sm: "0.375rem",
        DEFAULT: "0.625rem",
        lg: "1rem",
        xl: "1.5rem",
        "2xl": "2rem",
      },
      boxShadow: {
        soft: "0 1px 2px var(--shadow-color), 0 8px 24px -12px var(--shadow-color)",
        lifted: "0 2px 4px var(--shadow-color), 0 24px 48px -20px var(--shadow-color)",
        lantern: "0 0 0 1px var(--lantern-ring), 0 0 32px -4px var(--lantern-glow)",
      },
      backgroundImage: {
        "lantern-radial": "radial-gradient(ellipse at center, var(--lantern-glow) 0%, transparent 65%)",
        "warm-fade": "linear-gradient(180deg, transparent 0%, var(--background) 100%)",
      },
      transitionTimingFunction: {
        "out-soft": "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      keyframes: {
        flicker: {
          "0%, 100%": { opacity: "1" },
          "45%": { opacity: "0.92" },
          "50%": { opacity: "0.85" },
          "55%": { opacity: "0.95" },
        },
        "float-slow": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-6px)" },
        },
        "fade-up": {
          from: { opacity: "0", transform: "translateY(12px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        flicker: "flicker 4s ease-in-out infinite",
        "float-slow": "float-slow 6s ease-in-out infinite",
        "fade-up": "fade-up 0.6s cubic-bezier(0.22, 1, 0.36, 1) both",
      },
      zIndex: {
        canvas: "0",
        content: "10",
        nav: "50",
        overlay: "60",
      },
    },
  },
  plugins: [],
};

export default config;
