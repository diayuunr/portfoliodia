"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Disc3, Music2, Pause, Play, Power, X } from "lucide-react";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";

const PLAYLIST_ID = "2ugHZxDlTuMiCVh01wzc1A";
const PLAYLIST_URI = `spotify:playlist:${PLAYLIST_ID}`;
const EMBED_FALLBACK_URL = `https://open.spotify.com/embed/playlist/${PLAYLIST_ID}?utm_source=generator&theme=0`;
const SPOTIFY_IFRAME_API_SRC = "https://open.spotify.com/embed/iframe-api/v1";

interface SpotifyPlaybackUpdateEvent {
  data: {
    isPaused: boolean;
    isBuffering?: boolean;
    position?: number;
    duration?: number;
  };
}

interface SpotifyEmbedController {
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  destroy?: () => void;
  addListener: (event: "playback_update" | "ready", callback: (e: SpotifyPlaybackUpdateEvent) => void) => void;
}

interface SpotifyIframeApi {
  createController: (
    element: HTMLElement,
    options: { uri: string; width: string | number; height: string | number; theme?: "dark" | "light" },
    callback: (controller: SpotifyEmbedController) => void,
  ) => void;
}

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: SpotifyIframeApi) => void;
    __spotifyIframeApi?: SpotifyIframeApi;
  }
}

/**
 * Custom SVG vinyl record disc with concentric grooves, warm sheen highlight,
 * and a studio-amber center label bearing "playlistdia".
 * Spins continuously while `spinning` is true and pauses cleanly in place when false.
 */
function VinylDisc({ spinning, size = 76 }: { spinning: boolean; size?: number }) {
  const uid = useId();
  const bodyId = `${uid}-body`;
  const sheenId = `${uid}-sheen`;
  const labelId = `${uid}-label`;
  const arcTopId = `${uid}-arc-top`;
  const arcBottomId = `${uid}-arc-bottom`;

  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      aria-hidden
      className="vinyl-disc-spin block drop-shadow-[0_10px_24px_rgba(0,0,0,0.65)]"
      style={{ animationPlayState: spinning ? "running" : "paused" }}
    >
      <defs>
        <radialGradient id={bodyId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#26221f" />
          <stop offset="52%" stopColor="#151311" />
          <stop offset="88%" stopColor="#1d1a17" />
          <stop offset="100%" stopColor="#0f0d0c" />
        </radialGradient>
        <linearGradient id={sheenId} x1="12%" y1="12%" x2="88%" y2="88%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
          <stop offset="32%" stopColor="#ffffff" stopOpacity="0.0" />
          <stop offset="68%" stopColor="#f0a94b" stopOpacity="0.0" />
          <stop offset="100%" stopColor="#f0a94b" stopOpacity="0.14" />
        </linearGradient>
        <radialGradient id={labelId} cx="42%" cy="38%" r="62%">
          <stop offset="0%" stopColor="#f7c873" />
          <stop offset="55%" stopColor="#e89e3c" />
          <stop offset="100%" stopColor="#b86b24" />
        </radialGradient>
        <path id={arcTopId} d="M 39,60 A 21,21 0 1,1 81,60" />
        <path id={arcBottomId} d="M 81,60 A 21,21 0 1,1 39,60" />
      </defs>

      {/* Outer vinyl record slab */}
      <circle cx="60" cy="60" r="58" fill={`url(#${bodyId})`} stroke="#3a332d" strokeWidth="1.2" />

      {/* Subtle concentric record grooves */}
      {[53, 49, 45, 41, 37, 33].map((r) => (
        <circle
          key={r}
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={r % 2 === 0 ? "rgba(255,240,218,0.06)" : "rgba(255,240,218,0.09)"}
          strokeWidth="0.7"
        />
      ))}

      {/* Subtle angled light reflection across grooves */}
      <circle cx="60" cy="60" r="57" fill={`url(#${sheenId})`} />

      {/* Warm lantern-amber center label */}
      <circle cx="60" cy="60" r="26.5" fill={`url(#${labelId})`} stroke="#2a2018" strokeWidth="1.2" />
      <circle cx="60" cy="60" r="23.5" fill="none" stroke="rgba(27,19,9,0.28)" strokeWidth="0.7" strokeDasharray="2 2" />

      {/* Curved "playlistdia" typography on the center label */}
      <text
        fill="#1b1309"
        fontSize="6.7"
        fontWeight="700"
        letterSpacing="1.15"
        fontFamily="var(--font-mono), ui-monospace, monospace"
      >
        <textPath href={`#${arcTopId}`} startOffset="50%" textAnchor="middle">
          playlistdia
        </textPath>
      </text>
      <text
        fill="#2b1e12"
        fontSize="5.2"
        fontWeight="600"
        letterSpacing="1.1"
        fontFamily="var(--font-mono), ui-monospace, monospace"
        opacity="0.82"
      >
        <textPath href={`#${arcBottomId}`} startOffset="50%" textAnchor="middle">
          • 33 RPM •
        </textPath>
      </text>

      {/* Center spindle hole */}
      <circle cx="60" cy="60" r="4.6" fill="#1b1816" stroke="#3c3026" strokeWidth="1" />
    </svg>
  );
}

/**
 * Global persistent Spotify vinyl player mounted in `RootLayout`.
 * - Displays a floating vinyl record ("playlistdia") in the bottom-right corner.
 * - Spins smoothly ONLY while Spotify reports active playback (`!isPaused`), and stops in place when paused/off.
 * - Uses Spotify's official iFrame API for real-time playback state & play/pause toggle,
 *   with a graceful standard iframe fallback if the API script is blocked.
 */
export default function SpotifyVinylPlayer() {
  const reducedMotion = usePrefersReducedMotion();

  const [panelOpen, setPanelOpen] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [apiReady, setApiReady] = useState(false);
  const [useFallback, setUseFallback] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteDismissed, setInviteDismissed] = useState(false);

  const embedMountRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<SpotifyEmbedController | null>(null);

  /** Safely pauses & destroys the Spotify controller and clears the imperative mount container. */
  const teardownController = useCallback(() => {
    const ctrl = controllerRef.current;
    controllerRef.current = null;
    if (ctrl) {
      try {
        ctrl.pause?.();
      } catch {
        // Ignore if the Spotify iframe is already detached
      }
      try {
        ctrl.destroy?.();
      } catch {
        // Ignore if the Spotify iframe is already detached
      }
    }
    if (embedMountRef.current) {
      embedMountRef.current.replaceChildren();
    }
  }, []);

  // Show a gentle invitation bubble next to the vinyl shortly after arrival
  useEffect(() => {
    if (inviteDismissed || panelOpen || enabled) {
      setShowInvite(false);
      return;
    }
    const id = window.setTimeout(() => setShowInvite(true), 1200);
    return () => window.clearTimeout(id);
  }, [inviteDismissed, panelOpen, enabled]);

  // Close panel on Escape key for keyboard accessibility
  useEffect(() => {
    if (!panelOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPanelOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panelOpen]);

  // Mount Spotify iFrame API controller into an imperative child slot (so Spotify's
  // DOM replacement never conflicts with React's own virtual DOM tree on unmount).
  useEffect(() => {
    if (!enabled) {
      teardownController();
      setIsPlaying(false);
      setApiReady(false);
      setUseFallback(false);
      return;
    }

    let cancelled = false;
    let fallbackTimer: number | undefined;

    const mountController = (api: SpotifyIframeApi) => {
      const container = embedMountRef.current;
      if (cancelled || !container) return;

      // Create an isolated child slot because Spotify replaces the target node with an <iframe>.
      const slot = document.createElement("div");
      container.replaceChildren(slot);

      try {
        api.createController(
          slot,
          { uri: PLAYLIST_URI, width: "100%", height: 352, theme: "dark" },
          (controller) => {
            if (cancelled) {
              try {
                controller.destroy?.();
              } catch {
                // Ignore teardown race
              }
              return;
            }
            controllerRef.current = controller;
            setApiReady(true);
            controller.addListener("playback_update", (e) => {
              if (!cancelled && e?.data) {
                setIsPlaying(!e.data.isPaused);
              }
            });
          },
        );
      } catch (error) {
        console.warn("[SpotifyVinylPlayer] Falling back to standard Spotify embed.", error);
        if (!cancelled) setUseFallback(true);
      }
    };

    if (window.__spotifyIframeApi) {
      mountController(window.__spotifyIframeApi);
    } else {
      const prevCallback = window.onSpotifyIframeApiReady;
      window.onSpotifyIframeApiReady = (api: SpotifyIframeApi) => {
        window.__spotifyIframeApi = api;
        prevCallback?.(api);
        mountController(api);
      };

      const existingScript = document.querySelector<HTMLScriptElement>(`script[src="${SPOTIFY_IFRAME_API_SRC}"]`);
      if (!existingScript) {
        const script = document.createElement("script");
        script.src = SPOTIFY_IFRAME_API_SRC;
        script.async = true;
        script.onerror = () => {
          if (!cancelled) setUseFallback(true);
        };
        document.body.appendChild(script);
      }

      // If the API does not initialize within 6s (e.g. blocked script), fall back to plain embed
      fallbackTimer = window.setTimeout(() => {
        if (!cancelled && !controllerRef.current) {
          setUseFallback(true);
        }
      }, 6000);
    }

    return () => {
      cancelled = true;
      if (fallbackTimer) window.clearTimeout(fallbackTimer);
      teardownController();
    };
  }, [enabled, teardownController]);

  const handleDiscClick = useCallback(() => {
    setInviteDismissed(true);
    setShowInvite(false);
    if (!enabled) {
      setEnabled(true);
      setPanelOpen(true);
      return;
    }
    setPanelOpen((prev) => !prev);
  }, [enabled]);

  const handleTogglePlay = useCallback(() => {
    if (!enabled) {
      setEnabled(true);
      setPanelOpen(true);
      return;
    }
    try {
      controllerRef.current?.togglePlay();
    } catch {
      // Ignore if controller is mid-transition
    }
  }, [enabled]);

  const handleTurnOff = useCallback(() => {
    teardownController();
    setEnabled(false);
    setIsPlaying(false);
    setApiReady(false);
    setUseFallback(false);
  }, [teardownController]);

  const shouldSpin = isPlaying && !reducedMotion;

  return (
    <aside
      aria-label="Background music playlist (playlistdia)"
      className="pointer-events-none fixed bottom-4 right-4 z-overlay flex flex-col items-end gap-2.5 sm:bottom-5 sm:right-5 sm:gap-3"
    >
      {/* Expandable Turntable / Spotify Playlist Panel (kept mounted when minimized so music keeps playing) */}
      <div
        aria-hidden={!panelOpen}
        className={`glass-warm w-[min(340px,calc(100vw-2.5rem))] origin-bottom-right overflow-hidden rounded-2xl shadow-lifted transition-[opacity,transform] duration-300 ease-out-soft ${
          panelOpen
            ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
            : "pointer-events-none translate-y-4 scale-95 opacity-0"
        }`}
      >
        {/* Panel Header */}
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Disc3
              aria-hidden
              size={16}
              className={`shrink-0 text-lantern ${shouldSpin ? "vinyl-disc-spin" : ""}`}
            />
            <div className="min-w-0">
              <p className="truncate font-mono text-xs font-semibold tracking-wider text-foreground">
                playlistdia
              </p>
              <p className="text-[11px] text-muted-foreground">
                {!enabled ? "Music is off" : isPlaying ? "Now spinning · Spotify" : "Paused · Tap play below"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {enabled && apiReady && !useFallback && (
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? "Pause playlist" : "Play playlist"}
                title={isPlaying ? "Pause" : "Play"}
                className="grid size-8 cursor-pointer place-items-center rounded-full border border-border bg-surface/70 text-foreground transition-colors hover:border-lantern/60 hover:text-lantern"
              >
                {isPlaying ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden className="translate-x-px" />}
              </button>
            )}

            {enabled && (
              <button
                type="button"
                onClick={handleTurnOff}
                aria-label="Turn off background music"
                title="Turn off music"
                className="grid size-8 cursor-pointer place-items-center rounded-full border border-border bg-surface/70 text-muted-foreground transition-colors hover:border-terracotta/70 hover:text-terracotta"
              >
                <Power size={14} aria-hidden />
              </button>
            )}

            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              aria-label="Minimize music player"
              title="Minimize (keeps playing)"
              className="grid size-8 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-surface hover:text-foreground"
            >
              <ChevronDown size={16} aria-hidden />
            </button>
          </div>
        </div>

        {/* Spotify Playlist Body */}
        <div className="p-3">
          {enabled ? (
            <div className="overflow-hidden rounded-xl bg-[#161311]">
              {useFallback ? (
                <iframe
                  title="playlistdia on Spotify"
                  src={EMBED_FALLBACK_URL}
                  width="100%"
                  height="352"
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  loading="lazy"
                  className="block w-full border-0"
                />
              ) : (
                <div ref={embedMountRef} className="min-h-[352px] w-full" />
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border/80 bg-surface/40 px-4 py-8 text-center">
              <VinylDisc spinning={false} size={64} />
              <p className="text-xs leading-relaxed text-muted-foreground">
                Background music is currently turned off.
              </p>
              <button
                type="button"
                onClick={() => setEnabled(true)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-lantern px-5 py-2 text-xs font-semibold text-primary-foreground shadow-lantern transition-transform duration-200 hover:-translate-y-0.5 hover:bg-lantern-deep"
              >
                <Play size={13} aria-hidden />
                Turn On playlistdia
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Floating Vinyl Record + Inviting Speech Bubble */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        {showInvite && !panelOpen && !enabled && (
          <div
            role="status"
            className="glass-warm pointer-events-auto relative flex items-center gap-1.5 rounded-2xl border-lantern/35 py-1.5 pl-3 pr-1.5 shadow-soft animate-fade-up sm:gap-2 sm:py-2 sm:pl-3.5 sm:pr-2"
          >
            <button
              type="button"
              onClick={handleDiscClick}
              className="flex cursor-pointer items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lantern"
            >
              <Music2 aria-hidden size={13} className="shrink-0 text-lantern sm:size-3.5" />
              <span className="leading-tight">
                <span className="block text-[11px] font-medium text-foreground sm:text-xs">Need a soundtrack?</span>
                <span className="block text-[10px] text-muted-foreground sm:text-[11px]">Spin Diayu&apos;s playlist</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setInviteDismissed(true);
                setShowInvite(false);
              }}
              aria-label="Dismiss music hint"
              className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground/80 transition-colors hover:bg-surface hover:text-foreground"
            >
              <X size={12} aria-hidden />
            </button>

            {/* Little speech-bubble tail pointing toward the vinyl */}
            <span
              aria-hidden
              className="pointer-events-none absolute -right-1.5 top-1/2 size-3 -translate-y-1/2 rotate-45 border-r border-t border-lantern/35 bg-background/90"
            />
          </div>
        )}

        <button
          type="button"
          onClick={handleDiscClick}
          aria-expanded={panelOpen}
          aria-label={
            panelOpen
              ? "Minimize playlistdia music player"
              : isPlaying
                ? "Open playlistdia (currently playing)"
                : "Open playlistdia background music"
          }
          className="group pointer-events-auto relative flex cursor-pointer items-center justify-center rounded-full p-1 transition-transform duration-300 ease-out-soft hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lantern"
        >
          {/* Soft warm halo that glows gently when the record is spinning */}
          <span
            aria-hidden
            className={`pointer-events-none absolute -inset-1.5 rounded-full bg-lantern/25 blur-md transition-opacity duration-500 ${
              isPlaying ? "opacity-100" : "opacity-0 group-hover:opacity-55"
            }`}
          />

          {/* Vinyl Record SVG */}
          <span className="relative block sm:hidden">
            <VinylDisc spinning={shouldSpin} size={58} />
          </span>
          <span className="relative hidden sm:block">
            <VinylDisc spinning={shouldSpin} size={78} />
          </span>

          {/* Live playing indicator dot on bottom-right edge of the disc */}
          <span
            aria-hidden
            className={`absolute bottom-1.5 right-1.5 flex size-3.5 items-center justify-center rounded-full border-2 border-background transition-colors duration-300 ${
              isPlaying ? "bg-lantern shadow-[0_0_10px_var(--lantern)]" : enabled ? "bg-muted-foreground/70" : "bg-surface-raised"
            }`}
          />
        </button>
      </div>
    </aside>
  );
}
