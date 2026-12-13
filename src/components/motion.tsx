"use client";

/* ─────────────────────────────────────────────────────────
 * HOME PAGE STORYBOARD
 *
 * Header and hero shell render immediately (never held blank).
 *
 *    0ms   header + hero card visible
 *  100ms   hero number rolls up digit by digit (600ms)
 *  450ms   lifespan card rises, step lines draw in (900ms)
 *  600ms   wallet check card rises
 *  750ms   token lookup card rises
 *  900ms   survival curve card rises, lines draw in (900ms)
 * 1050ms   launchpad table card rises
 *
 * Below the fold (graduation, method, creators, embed): each card rises as it
 * scrolls into view; its table rows cascade 40ms apart and its figures roll up.
 *
 * DETAIL PAGE STORYBOARD (/t/<mint>, /w/<address>)
 *
 *    0ms   kicker line
 *   80ms   token or wallet name rises
 *  200ms   headline figure rolls up (600ms)
 *  380ms   fact rows cascade, 50ms apart
 *  700ms   share buttons rise
 * ───────────────────────────────────────────────────────── */

import { animate, motion, MotionConfig, useInView, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

const noSubscribe = () => () => {};

export const TIMING = {
  heroNumber: 100,
  lifespans: 450,
  wallet: 600,
  token: 750,
  curve: 900,
  table: 1050,
} as const;

/** Detail pages (death certificate, wallet graveyard). */
export const DETAIL_TIMING = {
  kicker: 0,
  name: 80,
  figure: 200,
  rows: 380,
  rowStagger: 50,
  share: 700,
} as const;

const ROW = { stagger: 0.04, cap: 12, offsetY: 8 };

export const SPRINGS = {
  stiff: { type: "spring" as const, stiffness: 350, damping: 28 },
  smooth: { type: "spring" as const, stiffness: 300, damping: 30 },
  height: { type: "spring" as const, visualDuration: 0.35, bounce: 0.12 },
};

const CARD = { offsetY: 16, spring: SPRINGS.stiff };
const STAGES = [TIMING.lifespans, TIMING.wallet, TIMING.token, TIMING.curve, TIMING.table];

const StageContext = createContext(0);
export const useStage = () => useContext(StageContext);

/** Single stage integer drives the whole entrance. Honours prefers-reduced-motion. */
export function PageStage({ children }: { children: ReactNode }) {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const timers = STAGES.map((ms, i) => setTimeout(() => setStage(i + 1), ms));
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <StageContext.Provider value={stage}>{children}</StageContext.Provider>
    </MotionConfig>
  );
}

/** A section that rises into place once the page reaches `at`. Stays visible after (stage >= at). */
export function Reveal({ at, children }: { at: number; children: ReactNode }) {
  const stage = useStage();
  const shown = stage >= at;
  return (
    <motion.div
      initial={{ opacity: 0, y: CARD.offsetY }}
      animate={{ opacity: shown ? 1 : 0, y: shown ? 0 : CARD.offsetY }}
      transition={CARD.spring}
    >
      {children}
    </motion.div>
  );
}

/* ---------- Rolling hero number ---------- */

const DIGIT = { mountMs: 600, staggerBudgetMs: 200, ease: [0.16, 1, 0.3, 1] as const };

function RollingDigit({ digit, delayMs, go }: { digit: number; delayMs: number; go: boolean }) {
  return (
    <span className="relative inline-block h-[1em] overflow-hidden align-top" style={{ width: "0.62em" }}>
      <motion.span
        className="absolute inset-x-0 top-0 flex flex-col"
        style={{ willChange: "transform" }}
        initial={{ y: "0%" }}
        animate={{ y: go ? `-${digit * 10}%` : "0%" }}
        transition={{ duration: DIGIT.mountMs / 1000, ease: DIGIT.ease, delay: delayMs / 1000 }}
      >
        {Array.from({ length: 10 }, (_, d) => (
          <span key={d} className="block h-[1em] leading-none">
            {d}
          </span>
        ))}
      </motion.span>
    </span>
  );
}

/** Slot-machine reveal for a short figure like "83%". Non-digits render as-is; screen readers get the plain value. */
export function RollingNumber({ value, delayMs = TIMING.heroNumber }: { value: string; delayMs?: number }) {
  const reduce = useReducedMotion();
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const [go, setGo] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(() => setGo(true))), Math.max(50, delayMs));
    return () => clearTimeout(t);
  }, [delayMs]);

  // Server HTML and the first client render show the plain value, so crawlers,
  // link previews and no-JS readers get "83%", not ten-digit strips.
  if (reduce || !mounted) return <>{value}</>;
  const chars = [...value];
  const digits = chars.filter((c) => /\d/.test(c)).length;
  let seen = 0;
  return (
    <span className="inline-flex tabular-nums leading-none" aria-label={value}>
      {chars.map((c, i) => {
        if (!/\d/.test(c)) {
          return (
            <span key={i} aria-hidden className="leading-none">
              {/* A plain space collapses inside inline-flex; keep it. */}
              {c === " " ? "\u00a0" : c}
            </span>
          );
        }
        const delay = digits > 1 ? (seen++ / (digits - 1)) * DIGIT.staggerBudgetMs : 0;
        return (
          <span key={i} aria-hidden>
            <RollingDigit digit={Number(c)} delayMs={delay} go={go} />
          </span>
        );
      })}
    </span>
  );
}

/* ---------- Height that follows content ---------- */

/** Animates container height to its content (ResizeObserver), so results don't jump the page. */
export function AnimatedHeight({ children }: { children: ReactNode }) {
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | "auto">("auto");

  useEffect(() => {
    const el = inner.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setHeight(Math.ceil(entry.contentRect.height)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <motion.div animate={{ height }} transition={SPRINGS.height} style={{ overflow: "hidden" }}>
      <div ref={inner}>{children}</div>
    </motion.div>
  );
}

/** Row cascade for result lists: first mount only, tight stagger, capped at 10 items. */
export function StaggerRow({ index, children }: { index: number; children: ReactNode }) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...SPRINGS.stiff, delay: Math.min(index, 10) * 0.04 }}
    >
      {children}
    </motion.li>
  );
}

/* ---------- Chart line draw ---------- */

/** Draws a line from left to right once it scrolls into view. */
export function DrawPath({ d, stroke, delay = 0 }: { d: string; stroke: string; delay?: number }) {
  const ref = useRef<SVGPathElement>(null);
  const inView = useInView(ref, { once: true, margin: "-10% 0px" });
  const progress = useMotionValue(0);
  const opacity = useTransform(progress, [0, 0.05], [0, 1]);

  useEffect(() => {
    if (!inView) return;
    const controls = animate(progress, 1, { duration: 0.9, ease: [0.33, 1, 0.68, 1], delay });
    return () => controls.stop();
  }, [inView, delay, progress]);

  return (
    <motion.path
      ref={ref}
      d={d}
      fill="none"
      stroke={stroke}
      strokeWidth={2}
      strokeLinejoin="round"
      strokeLinecap="round"
      style={{ pathLength: progress, opacity }}
    />
  );
}

/* ---------- Below the fold ---------- */

const InViewContext = createContext(false);

/** A card that rises when it scrolls into view, for sections below the fold. Rows and figures inside follow it. */
export function ScrollReveal({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -12% 0px" });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: CARD.offsetY }}
      animate={{ opacity: inView ? 1 : 0, y: inView ? 0 : CARD.offsetY }}
      transition={CARD.spring}
    >
      <InViewContext.Provider value={inView}>{children}</InViewContext.Provider>
    </motion.div>
  );
}

/** A table row that cascades in once its ScrollReveal is in view, or once the page reaches stage `at`. */
export function CascadeRow({ index, at, children, className }: { index: number; at?: number; children: ReactNode; className?: string }) {
  const inView = useContext(InViewContext);
  const stage = useStage();
  const shown = inView || (at !== undefined && stage >= at);
  return (
    <motion.tr
      className={className}
      initial={{ opacity: 0, y: ROW.offsetY }}
      animate={{ opacity: shown ? 1 : 0, y: shown ? 0 : ROW.offsetY }}
      transition={{ ...SPRINGS.stiff, delay: shown ? Math.min(index, ROW.cap) * ROW.stagger : 0 }}
    >
      {children}
    </motion.tr>
  );
}

/** A figure that rolls up once its ScrollReveal is in view; plain text until then (and for SSR). */
export function RollWhenVisible({ value, delayMs = 0 }: { value: string; delayMs?: number }) {
  const inView = useContext(InViewContext);
  return inView ? <RollingNumber value={value} delayMs={delayMs} /> : <>{value}</>;
}

/* ---------- Detail pages ---------- */

/** Wraps a detail page so its entrance honours prefers-reduced-motion. */
export function DetailStage({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/** Rises into place after `delayMs` (from DETAIL_TIMING) on mount. */
export function Rise({ delayMs, children, className }: { delayMs: number; children: ReactNode; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...SPRINGS.smooth, delay: delayMs / 1000 }}
    >
      {children}
    </motion.div>
  );
}

/** A fact row on a detail page: cascades after the headline figure. */
export function RiseRow({ index, children, className }: { index: number; children: ReactNode; className?: string }) {
  return (
    <Rise delayMs={DETAIL_TIMING.rows + index * DETAIL_TIMING.rowStagger} className={className}>
      {children}
    </Rise>
  );
}
