"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Mail, RotateCcw, Sparkles, Wind } from "lucide-react";
import type { TotemGameProps } from "./types";

const ARENA_W = 440;
const ARENA_H = 260;
const GROUND_Y = 224;
const LAUNCH_X = 76;
const LAUNCH_Y = 186;

const TARGET_SCORE = 6;
const TOTAL_ENVELOPES = 10;
const GRAVITY = 560; // px / s^2
const MAX_PULL = 92;
const MIN_PULL = 14;
const SPEED_SCALE = 5.7;

const MAIL_LABELS = [
  "Hi!",
  "Collab?",
  "Coffee?",
  "Awesome!",
  "Let's build",
  "Hello!",
  "Great work",
  "Say hi",
  "VIP Mail",
  "Last one!",
] as const;

interface EnvelopeState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  golden: boolean;
  label: string;
  closestDist: number;
}

interface MailboxState {
  x: number;
  y: number;
  minX: number;
  maxX: number;
  speed: number;
  dir: 1 | -1;
  flagUp: boolean;
  hitAt: number;
}

interface BurstParticle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
}

/**
 * Generates the next mailbox placement & wind speed based on current score so
 * difficulty ramps naturally from a calm first toss to breezy moving targets.
 */
function createMailboxChallenge(score: number): { mailbox: MailboxState; wind: number } {
  const y = 172 - (score >= 3 ? Math.round(Math.random() * 18) : 0);

  if (score === 0) {
    return {
      mailbox: { x: 300, y: 176, minX: 300, maxX: 300, speed: 0, dir: 1, flagUp: false, hitAt: 0 },
      wind: 0,
    };
  }

  if (score === 1) {
    const x = 248 + Math.round(Math.random() * 124);
    return {
      mailbox: { x, y: 174, minX: x, maxX: x, speed: 0, dir: 1, flagUp: false, hitAt: 0 },
      wind: 0,
    };
  }

  const span = Math.min(130, 68 + score * 14);
  const center = 290 + Math.round((Math.random() - 0.5) * 60);
  const minX = Math.max(210, Math.round(center - span / 2));
  const maxX = Math.min(392, Math.round(center + span / 2));
  const startX = Math.round((minX + maxX) / 2);
  const speed = 28 + score * 9;

  const windMag = score <= 3 ? 45 + Math.random() * 35 : 70 + Math.random() * 55;
  const windDir = Math.random() < 0.5 ? -1 : 1;
  const wind = Math.round(windMag * windDir);

  return {
    mailbox: {
      x: startX,
      y,
      minX,
      maxX,
      speed,
      dir: Math.random() < 0.5 ? 1 : -1,
      flagUp: false,
      hitAt: 0,
    },
    wind,
  };
}

/**
 * Computes a short dotted preview trajectory from a launch velocity and wind value.
 * Stops early so players still read distance and breeze for the landing.
 */
function buildPreviewDots(vx: number, vy: number, wind: number): Array<{ x: number; y: number }> {
  const dots: Array<{ x: number; y: number }> = [];
  const step = 0.055;
  for (let i = 1; i <= 9; i++) {
    const t = i * step;
    const x = LAUNCH_X + vx * t + 0.5 * wind * t * t;
    const y = LAUNCH_Y + vy * t + 0.5 * GRAVITY * t * t;
    if (y > GROUND_Y || x > ARENA_W || x < 0) break;
    dots.push({ x, y });
  }
  return dots;
}

/**
 * Totem Mini-Game #5 (Mailbox): Mail Toss.
 * Pull back and release (mouse/touch slingshot) or use Arrow keys + Spacebar to lob
 * letters across the sunny island courtyard into a moving mailbox against the breeze.
 */
export default function MailTossGame({ onWin, reducedMotion }: TotemGameProps) {
  const [score, setScore] = useState<number>(0);
  const [envelopesLeft, setEnvelopesLeft] = useState<number>(TOTAL_ENVELOPES);
  const [streak, setStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [status, setStatus] = useState<"playing" | "won" | "lost">("playing");
  const [flashText, setFlashText] = useState<string | null>(null);
  const [wind, setWind] = useState<number>(0);

  // Visual render state updated by the 60fps loop
  const [mailbox, setMailbox] = useState<MailboxState>(() => createMailboxChallenge(0).mailbox);
  const [envelope, setEnvelope] = useState<EnvelopeState | null>(null);
  const [particles, setParticles] = useState<BurstParticle[]>([]);

  // Aiming state (pointer slingshot or keyboard charge)
  const [pullVec, setPullVec] = useState<{ dx: number; dy: number } | null>(null);
  const [kbAngleDeg, setKbAngleDeg] = useState<number>(46);
  const [kbCharging, setKbCharging] = useState<boolean>(false);
  const [kbPower, setKbPower] = useState<number>(0);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);
  const mailboxRef = useRef<MailboxState>(mailbox);
  const envelopeRef = useRef<EnvelopeState | null>(null);
  const particlesRef = useRef<BurstParticle[]>([]);
  const windRef = useRef<number>(0);
  const scoreRef = useRef<number>(0);
  const envelopesLeftRef = useRef<number>(TOTAL_ENVELOPES);
  const streakRef = useRef<number>(0);
  const bestStreakRef = useRef<number>(0);
  const kbChargeRef = useRef<{ active: boolean; power: number; dir: 1 | -1 }>({
    active: false,
    power: 0.35,
    dir: 1,
  });
  const flashTimerRef = useRef<number | null>(null);
  const nextChallengeTimerRef = useRef<number | null>(null);
  const particleIdRef = useRef<number>(1);

  const currentShotIdx = TOTAL_ENVELOPES - envelopesLeft;
  const isNextGolden = (currentShotIdx + 1) % 3 === 0;
  const nextLabel = MAIL_LABELS[currentShotIdx % MAIL_LABELS.length] ?? "Hi!";

  const triggerFlash = useCallback((msg: string) => {
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    setFlashText(msg);
    flashTimerRef.current = window.setTimeout(() => setFlashText(null), 950);
  }, []);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
      if (nextChallengeTimerRef.current !== null) window.clearTimeout(nextChallengeTimerRef.current);
    };
  }, []);

  const spawnBurst = useCallback(
    (x: number, y: number, golden: boolean) => {
      if (reducedMotion) return;
      const palette = golden
        ? ["#ffd166", "#fff3b0", "#ff9f1c", "#ffffff"]
        : ["#8ccf8a", "#ffd166", "#ffffff", "#4da3ff"];
      const created: BurstParticle[] = Array.from({ length: 12 }, (_, idx) => {
        const a = (idx / 12) * Math.PI * 2 + Math.random() * 0.3;
        const spd = 75 + Math.random() * 115;
        return {
          id: particleIdRef.current++,
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 45,
          color: palette[idx % palette.length],
          life: 1,
        };
      });
      particlesRef.current = [...particlesRef.current, ...created];
      setParticles(particlesRef.current);
    },
    [reducedMotion],
  );

  const launchEnvelope = useCallback(
    (vx: number, vy: number) => {
      if (status !== "playing" || envelopeRef.current !== null || envelopesLeftRef.current <= 0) {
        return;
      }

      const shotNumber = TOTAL_ENVELOPES - envelopesLeftRef.current + 1;
      const golden = shotNumber % 3 === 0;
      const label = MAIL_LABELS[(shotNumber - 1) % MAIL_LABELS.length] ?? "Hi!";

      const nextLeft = envelopesLeftRef.current - 1;
      envelopesLeftRef.current = nextLeft;
      setEnvelopesLeft(nextLeft);

      const launched: EnvelopeState = {
        x: LAUNCH_X,
        y: LAUNCH_Y,
        vx,
        vy,
        angle: (Math.atan2(vy, vx) * 180) / Math.PI,
        golden,
        label,
        closestDist: Infinity,
      };
      envelopeRef.current = launched;
      setEnvelope(launched);
    },
    [status],
  );

  const restart = useCallback(() => {
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    if (nextChallengeTimerRef.current !== null) window.clearTimeout(nextChallengeTimerRef.current);

    const initial = createMailboxChallenge(0);
    mailboxRef.current = initial.mailbox;
    windRef.current = initial.wind;
    envelopeRef.current = null;
    particlesRef.current = [];
    scoreRef.current = 0;
    envelopesLeftRef.current = TOTAL_ENVELOPES;
    streakRef.current = 0;
    bestStreakRef.current = 0;
    dragOriginRef.current = null;
    kbChargeRef.current = { active: false, power: 0.35, dir: 1 };

    setMailbox(initial.mailbox);
    setWind(initial.wind);
    setEnvelope(null);
    setParticles([]);
    setScore(0);
    setEnvelopesLeft(TOTAL_ENVELOPES);
    setStreak(0);
    setBestStreak(0);
    setStatus("playing");
    setFlashText(null);
    setPullVec(null);
    setKbCharging(false);
    setKbPower(0);
  }, []);

  // Main 60fps physics loop: mailbox patrol, envelope flight, hit detection, particles, & keyboard charge
  useEffect(() => {
    if (status !== "playing") return;
    let rafId = 0;
    let lastTime = performance.now();

    const finishAttempt = (hit: boolean, env: EnvelopeState) => {
      envelopeRef.current = null;
      setEnvelope(null);

      if (hit) {
        const pts = env.golden ? 2 : 1;
        const nextScore = scoreRef.current + pts;
        const nextStreak = streakRef.current + 1;
        const nextBest = Math.max(bestStreakRef.current, nextStreak);

        scoreRef.current = nextScore;
        streakRef.current = nextStreak;
        bestStreakRef.current = nextBest;

        setScore(nextScore);
        setStreak(nextStreak);
        setBestStreak(nextBest);

        mailboxRef.current = {
          ...mailboxRef.current,
          flagUp: true,
          hitAt: performance.now(),
        };
        setMailbox(mailboxRef.current);
        spawnBurst(mailboxRef.current.x, mailboxRef.current.y - 12, env.golden);

        if (env.golden) {
          triggerFlash("GOLDEN MAIL! +2 ★");
        } else if (nextStreak >= 3) {
          triggerFlash(`ON FIRE! ${nextStreak}x STREAK`);
        } else if (Math.abs(windRef.current) >= 60) {
          triggerFlash("WIND MASTER! +1");
        } else {
          triggerFlash("SPECIAL DELIVERY! +1");
        }

        if (nextScore >= TARGET_SCORE) {
          setStatus("won");
          const used = TOTAL_ENVELOPES - envelopesLeftRef.current;
          onWin(`Scored ${nextScore} pts · ${used} mail · ${nextBest}x streak`);
          return;
        }

        if (envelopesLeftRef.current <= 0) {
          setStatus("lost");
          return;
        }

        // Briefly celebrate with the red flag up before moving to the next mailbox spot
        if (nextChallengeTimerRef.current !== null) {
          window.clearTimeout(nextChallengeTimerRef.current);
        }
        nextChallengeTimerRef.current = window.setTimeout(() => {
          const next = createMailboxChallenge(scoreRef.current);
          mailboxRef.current = next.mailbox;
          windRef.current = next.wind;
          setMailbox(next.mailbox);
          setWind(next.wind);
        }, 420);
      } else {
        streakRef.current = 0;
        setStreak(0);
        if (env.closestDist < 48) {
          triggerFlash("SO CLOSE!");
        } else {
          triggerFlash("Missed!");
        }

        if (envelopesLeftRef.current <= 0) {
          setStatus("lost");
        }
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;

      // 1. Mailbox patrol movement
      const box = mailboxRef.current;
      if (box.speed > 0 && !box.flagUp) {
        let nextX = box.x + box.dir * box.speed * dt;
        let nextDir = box.dir;
        if (nextX >= box.maxX) {
          nextX = box.maxX;
          nextDir = -1;
        } else if (nextX <= box.minX) {
          nextX = box.minX;
          nextDir = 1;
        }
        mailboxRef.current = { ...box, x: nextX, dir: nextDir };
        setMailbox(mailboxRef.current);
      }

      // 2. Keyboard power charge oscillator
      if (kbChargeRef.current.active) {
        let p = kbChargeRef.current.power + kbChargeRef.current.dir * dt * 0.95;
        if (p >= 1) {
          p = 1;
          kbChargeRef.current.dir = -1;
        } else if (p <= 0.3) {
          p = 0.3;
          kbChargeRef.current.dir = 1;
        }
        kbChargeRef.current.power = p;
        setKbPower(p);
      }

      // 3. Flying envelope physics & hitbox
      const env = envelopeRef.current;
      if (env) {
        const nextVx = env.vx + windRef.current * dt;
        const nextVy = env.vy + GRAVITY * dt;
        const nextX = env.x + nextVx * dt;
        const nextY = env.y + nextVy * dt;
        const angle = (Math.atan2(nextVy, nextVx) * 180) / Math.PI;

        const targetX = mailboxRef.current.x;
        const targetY = mailboxRef.current.y - 8;
        const dx = nextX - targetX;
        const dy = nextY - targetY;
        const dist = Math.hypot(dx, dy);
        const closestDist = Math.min(env.closestDist, dist);

        const updated: EnvelopeState = {
          ...env,
          x: nextX,
          y: nextY,
          vx: nextVx,
          vy: nextVy,
          angle,
          closestDist,
        };

        // Generous slot + box catch zone (ignore while previous hit celebration is resetting)
        const isHit = !mailboxRef.current.flagUp && Math.abs(dx) <= 29 && Math.abs(dy) <= 23;
        const outOfBounds = nextY >= GROUND_Y - 4 || nextX > ARENA_W + 30 || nextX < -30;

        if (isHit) {
          finishAttempt(true, updated);
        } else if (outOfBounds) {
          finishAttempt(false, updated);
        } else {
          envelopeRef.current = updated;
          setEnvelope(updated);
        }
      }

      // 4. Celebration particles
      if (particlesRef.current.length > 0) {
        const nextParticles = particlesRef.current
          .map((p) => ({
            ...p,
            x: p.x + p.vx * dt,
            y: p.y + p.vy * dt,
            vy: p.vy + 320 * dt,
            life: p.life - dt * 1.9,
          }))
          .filter((p) => p.life > 0);
        particlesRef.current = nextParticles;
        setParticles(nextParticles);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [status, onWin, spawnBurst, triggerFlash]);

  // Convert client pointer position to logical SVG coordinates
  const toSvgPoint = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * ARENA_W,
      y: ((clientY - rect.top) / rect.height) * ARENA_H,
    };
  };

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (status !== "playing" || envelopeRef.current !== null || envelopesLeftRef.current <= 0) {
      return;
    }
    const pt = toSvgPoint(e.clientX, e.clientY);
    if (!pt) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointerId
    }
    dragOriginRef.current = pt;
    setPullVec({ dx: 0, dy: 0 });
  };

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!dragOriginRef.current) return;
    const pt = toSvgPoint(e.clientX, e.clientY);
    if (!pt) return;

    // Pull-back vector: dragging down-left aims up-right
    let dx = dragOriginRef.current.x - pt.x;
    let dy = dragOriginRef.current.y - pt.y;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_PULL) {
      dx = (dx / dist) * MAX_PULL;
      dy = (dy / dist) * MAX_PULL;
    }
    setPullVec({ dx, dy });
  };

  const handlePointerUp = () => {
    if (!dragOriginRef.current) return;
    dragOriginRef.current = null;

    if (!pullVec) return;
    const dist = Math.hypot(pullVec.dx, pullVec.dy);
    setPullVec(null);

    if (dist < MIN_PULL) return;
    if (pullVec.dx < 10 || pullVec.dy > -6) {
      triggerFlash("Pull back & down to toss!");
      return;
    }

    launchEnvelope(pullVec.dx * SPEED_SCALE, pullVec.dy * SPEED_SCALE);
  };

  // Keyboard controls: ArrowUp/ArrowDown adjust angle, hold & release Space to toss
  useEffect(() => {
    if (status !== "playing") return;

    const onKeyDown = (e: KeyboardEvent) => {
      const targetEl = e.target instanceof HTMLElement ? e.target : null;
      if (targetEl?.closest("button")) return;

      if (e.code === "ArrowUp") {
        e.preventDefault();
        setKbAngleDeg((a) => Math.min(72, a + 3));
      } else if (e.code === "ArrowDown") {
        e.preventDefault();
        setKbAngleDeg((a) => Math.max(22, a - 3));
      } else if (e.code === "Space" && !e.repeat) {
        if (envelopeRef.current !== null || envelopesLeftRef.current <= 0) return;
        e.preventDefault();
        kbChargeRef.current = { active: true, power: 0.35, dir: 1 };
        setKbCharging(true);
        setKbPower(0.35);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space" && kbChargeRef.current.active) {
        e.preventDefault();
        const power = kbChargeRef.current.power;
        kbChargeRef.current.active = false;
        setKbCharging(false);
        setKbPower(0);

        const rad = (kbAngleDeg * Math.PI) / 180;
        const speed = power * MAX_PULL * SPEED_SCALE;
        launchEnvelope(Math.cos(rad) * speed, -Math.sin(rad) * speed);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [status, kbAngleDeg, launchEnvelope]);

  // Compute active aim velocity for dotted preview arc
  let aimVx = 0;
  let aimVy = 0;
  let showPreview = false;
  let pocketX = LAUNCH_X;
  let pocketY = LAUNCH_Y;

  if (pullVec && Math.hypot(pullVec.dx, pullVec.dy) >= MIN_PULL && pullVec.dx >= 10 && pullVec.dy <= -6) {
    aimVx = pullVec.dx * SPEED_SCALE;
    aimVy = pullVec.dy * SPEED_SCALE;
    showPreview = true;
    pocketX = LAUNCH_X - pullVec.dx * 0.42;
    pocketY = LAUNCH_Y - pullVec.dy * 0.42;
  } else if (kbCharging) {
    const rad = (kbAngleDeg * Math.PI) / 180;
    const speed = kbPower * MAX_PULL * SPEED_SCALE;
    aimVx = Math.cos(rad) * speed;
    aimVy = -Math.sin(rad) * speed;
    showPreview = true;
    pocketX = LAUNCH_X - Math.cos(rad) * kbPower * 36;
    pocketY = LAUNCH_Y + Math.sin(rad) * kbPower * 36;
  }

  const previewDots = showPreview ? buildPreviewDots(aimVx, aimVy, wind) : [];
  const windLabel =
    wind === 0 ? "Calm" : `${wind > 0 ? "→" : "←"} ${Math.round(Math.abs(wind) / 10)} mph`;
  const boxJiggle = !reducedMotion && mailbox.flagUp ? "translate(0, -2)" : undefined;

  return (
    <div>
      {/* Compact Roblox-style stats strip */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/6 px-3.5 py-2 font-mono text-xs">
        <div className="flex items-center gap-3.5">
          <span>
            <span className="text-white/55">Score </span>
            <strong className="text-[#8ccf8a]">
              {score}/{TARGET_SCORE}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1">
            <Mail className="size-3 text-white/55" aria-hidden />
            <strong className={isNextGolden && status === "playing" ? "text-[#ffd166]" : "text-white"}>
              {envelopesLeft}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1 text-white/75" title="Island breeze">
            <Wind className="size-3 text-[#7dd3fc]" aria-hidden />
            <span>{windLabel}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={restart}
          aria-label="Restart Mail Toss"
          className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[11px] font-medium text-white/80 transition-colors hover:bg-white/12 hover:text-white"
        >
          <RotateCcw className="size-3" aria-hidden />
          Reset
        </button>
      </div>

      {/* Interactive Courtyard Slingshot Arena */}
      <div className="relative overflow-hidden rounded-xl border border-white/15 shadow-inner">
        {/* Golden Mail & Streak Badges */}
        <div className="pointer-events-none absolute left-2.5 top-2.5 z-10 flex items-center gap-1.5">
          {status === "playing" && isNextGolden && !envelope && (
            <span className="rounded-full bg-[#ffd166]/95 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#1c1917] shadow-xs">
              ★ Golden Mail (+2)
            </span>
          )}
          {streak >= 2 && (
            <span className="rounded-full bg-[#00b06f]/90 px-2.5 py-0.5 font-mono text-[10px] font-bold text-white shadow-xs">
              {streak}x Streak
            </span>
          )}
        </div>

        {/* Floating Feedback Callout */}
        {flashText && (
          <div className="pointer-events-none absolute left-1/2 top-8 z-20 -translate-x-1/2 rounded-full bg-black/75 px-3 py-1 font-mono text-xs font-bold text-[#ffd166] backdrop-blur-xs">
            {flashText}
          </div>
        )}

        <svg
          ref={svgRef}
          viewBox={`0 0 ${ARENA_W} ${ARENA_H}`}
          role="application"
          aria-label="Mail Toss arena. Drag back and release to toss a letter into the mailbox, or use Arrow keys and Spacebar."
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="block w-full touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <defs>
            <linearGradient id="mail-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3568a8" />
              <stop offset="65%" stopColor="#6eaee8" />
              <stop offset="100%" stopColor="#b5e0ff" />
            </linearGradient>
            <linearGradient id="mail-grass" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#5fb85a" />
              <stop offset="100%" stopColor="#3f8a42" />
            </linearGradient>
          </defs>

          {/* Sky */}
          <rect x="0" y="0" width={ARENA_W} height={ARENA_H} fill="url(#mail-sky)" />

          {/* Cozy Clouds */}
          <g fill="rgba(255,255,255,0.72)">
            <rect x="42" y="28" width="54" height="14" rx="7" />
            <rect x="56" y="20" width="28" height="12" rx="6" />
            <rect x="214" y="38" width="62" height="14" rx="7" />
            <rect x="232" y="30" width="30" height="12" rx="6" />
            <rect x="348" y="22" width="48" height="12" rx="6" />
          </g>

          {/* Subtle Wind Ribbons when breeze is active */}
          {wind !== 0 && (
            <g stroke="rgba(255,255,255,0.45)" strokeWidth="2" strokeLinecap="round" fill="none">
              <path d={wind > 0 ? "M 145 78 Q 168 72 192 78" : "M 192 78 Q 168 72 145 78"} />
              <path d={wind > 0 ? "M 248 104 Q 272 98 296 104" : "M 296 104 Q 272 98 248 104"} />
              <polygon
                points={wind > 0 ? "196,78 189,74 189,82" : "141,78 148,74 148,82"}
                fill="rgba(255,255,255,0.55)"
                stroke="none"
              />
            </g>
          )}

          {/* Distant Rolling Island Hill */}
          <path d="M 0 224 Q 115 196 230 218 T 440 212 L 440 260 L 0 260 Z" fill="#4fa650" opacity="0.65" />

          {/* Foreground Grass Ground */}
          <rect x="0" y={GROUND_Y} width={ARENA_W} height={ARENA_H - GROUND_Y} fill="url(#mail-grass)" />
          <rect x="0" y={GROUND_Y} width={ARENA_W} height="4" fill="#7cd474" />

          {/* Wooden Slingshot Post */}
          <g>
            <rect x={LAUNCH_X - 5} y={LAUNCH_Y + 6} width="10" height={GROUND_Y - LAUNCH_Y - 4} rx="2" fill="#7c4d2b" />
            <path d={`M ${LAUNCH_X - 3} ${LAUNCH_Y + 12} L ${LAUNCH_X - 11} ${LAUNCH_Y - 4}`} stroke="#683d20" strokeWidth="5" strokeLinecap="round" />
            <path d={`M ${LAUNCH_X + 3} ${LAUNCH_Y + 12} L ${LAUNCH_X + 11} ${LAUNCH_Y - 4}`} stroke="#8f5b34" strokeWidth="5" strokeLinecap="round" />

            {/* Elastic Slingshot Band (Back) */}
            {!envelope && status === "playing" && (
              <line
                x1={LAUNCH_X - 10}
                y1={LAUNCH_Y - 3}
                x2={pocketX}
                y2={pocketY}
                stroke="#d97745"
                strokeWidth="3"
                strokeLinecap="round"
              />
            )}
          </g>

          {/* Dotted Aim Trajectory Preview */}
          {previewDots.map((dot, idx) => (
            <circle
              key={idx}
              cx={dot.x}
              cy={dot.y}
              r={Math.max(2, 4.2 - idx * 0.28)}
              fill={isNextGolden ? "#ffd166" : "#ffffff"}
              opacity={Math.max(0.25, 0.9 - idx * 0.08)}
            />
          ))}

          {/* Target Mailbox */}
          <g transform={`translate(${mailbox.x}, ${mailbox.y}) ${boxJiggle ?? ""}`}>
            {/* Wooden Post */}
            <rect x="-5" y="10" width="10" height={GROUND_Y - mailbox.y - 8} rx="2" fill="#7c4d2b" />
            <rect x="-12" y="8" width="24" height="5" rx="2" fill="#9a633b" />

            {/* Mailbox Shadow */}
            <ellipse cx="0" cy={GROUND_Y - mailbox.y + 3} rx="18" ry="3.5" fill="rgba(0,0,0,0.2)" />

            {/* Mailbox Body */}
            <path
              d="M -22 10 L -22 -12 C -22 -24 22 -24 22 -12 L 22 10 Z"
              fill="#2f7d57"
              stroke="#194530"
              strokeWidth="2.2"
            />
            {/* Front Mail Slot Opening (faces left toward launcher) */}
            <path
              d="M -22 10 L -22 -12 C -22 -20 -11 -20 -11 -12 L -11 10 Z"
              fill="#152b20"
            />
            <rect x="-20" y="-11" width="7" height="4" rx="1" fill="#8ccf8a" opacity="0.85" />

            {/* Cute Red Mailbox Flag (pops straight up on delivery!) */}
            <g transform={mailbox.flagUp ? "translate(8, -10) rotate(-82)" : "translate(8, -10) rotate(0)"}>
              <rect x="0" y="-2" width="16" height="3.5" rx="1.5" fill="#e63946" />
              <rect x="11" y="-8" width="6" height="8" rx="1" fill="#e63946" />
            </g>
            <circle cx="8" cy="-8" r="2.5" fill="#ffd166" />
          </g>

          {/* Ready-to-Toss Envelope sitting in slingshot pocket */}
          {!envelope && status === "playing" && envelopesLeft > 0 && (
            <g transform={`translate(${pocketX}, ${pocketY}) rotate(${showPreview ? (Math.atan2(aimVy, aimVx) * 180) / Math.PI : -12})`}>
              <rect
                x="-14"
                y="-9"
                width="28"
                height="18"
                rx="2.5"
                fill={isNextGolden ? "#ffe07d" : "#ffffff"}
                stroke={isNextGolden ? "#d97706" : "#334155"}
                strokeWidth="1.8"
              />
              <path
                d="M -13 -8 L 0 2 L 13 -8"
                fill="none"
                stroke={isNextGolden ? "#d97706" : "#64748b"}
                strokeWidth="1.6"
              />
              <circle cx="0" cy="2" r="2.8" fill={isNextGolden ? "#b45309" : "#e11d48"} />
            </g>
          )}

          {/* Elastic Slingshot Band (Front) */}
          {!envelope && status === "playing" && (
            <line
              x1={LAUNCH_X + 10}
              y1={LAUNCH_Y - 3}
              x2={pocketX}
              y2={pocketY}
              stroke="#f29b68"
              strokeWidth="3"
              strokeLinecap="round"
            />
          )}

          {/* Flying Envelope */}
          {envelope && (
            <g transform={`translate(${envelope.x}, ${envelope.y}) rotate(${envelope.angle})`}>
              <rect
                x="-14"
                y="-9"
                width="28"
                height="18"
                rx="2.5"
                fill={envelope.golden ? "#ffe07d" : "#ffffff"}
                stroke={envelope.golden ? "#d97706" : "#1e293b"}
                strokeWidth="1.8"
              />
              <path
                d="M -13 -8 L 0 2 L 13 -8"
                fill="none"
                stroke={envelope.golden ? "#d97706" : "#64748b"}
                strokeWidth="1.6"
              />
              <circle cx="0" cy="2" r="2.8" fill={envelope.golden ? "#b45309" : "#e11d48"} />
            </g>
          )}

          {/* Delivery Celebration Particles */}
          {particles.map((p) => (
            <rect
              key={p.id}
              x={p.x - 3}
              y={p.y - 3}
              width="6"
              height="6"
              rx="1"
              fill={p.color}
              opacity={Math.max(0, p.life)}
            />
          ))}
        </svg>
      </div>

      {/* Bottom Controls Hint / Result Banner */}
      {status === "playing" ? (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-xs text-white/75">
          <span className="truncate">
            <strong className="text-white">Drag back &amp; release</strong> to toss{" "}
            <span className="text-[#8ccf8a]">&ldquo;{nextLabel}&rdquo;</span>
          </span>
          <span className="shrink-0 font-mono text-[10px] text-white/50">
            or ↑↓ + Hold Space
          </span>
        </div>
      ) : (
        <div
          className={`mt-3.5 flex flex-col items-center justify-between gap-2.5 rounded-xl border px-4 py-3 text-center sm:flex-row sm:text-left ${
            status === "won"
              ? "border-[#00b06f]/55 bg-[#00b06f]/15"
              : "border-white/15 bg-white/8"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {status === "won" ? (
              <Sparkles className="size-5 shrink-0 text-[#ffd166]" aria-hidden />
            ) : (
              <Mail className="size-5 shrink-0 text-white/55" aria-hidden />
            )}
            <div>
              <p className="text-sm font-bold text-white">
                {status === "won" ? "Special Delivery Mastered! ✉" : "Out of Envelopes!"}
              </p>
              <p className="text-xs text-white/75">
                {status === "won"
                  ? `Scored ${score} pts with a ${bestStreak}x best streak!`
                  : `Delivered ${score}/${TARGET_SCORE} pts — watch the breeze and try again!`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={restart}
            className="shrink-0 cursor-pointer rounded-lg bg-[#00b06f] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#00c27a]"
          >
            {status === "won" ? "Toss Again" : "Try Again"}
          </button>
        </div>
      )}
    </div>
  );
}
