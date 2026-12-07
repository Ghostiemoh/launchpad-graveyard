"use client";

/* ─────────────────────────────────────────────────────────
 * HOME PAGE STORYBOARD
 *
 * Header and hero shell render immediately (never held blank).
 *
 *    0ms   header + hero card visible
 *  100ms   hero number rolls up digit by digit (600ms)
 *  450ms   wallet check card rises
 *  600ms   token lookup card rises
 *  750ms   survival curve card rises, lines draw in (900ms)
 *  900ms   launchpad table card rises
 * 1050ms   remaining cards rise (creator, embed)
 * ───────────────────────────────────────────────────────── */

import { animate, motion, MotionConfig, useInView, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

const noSubscribe = () => () => {};

export const TIMING = {
  heroNumber: 100,
  wallet: 450,
  token: 600,
  curve: 750,
  table: 900,
  rest: 1050,
} as const;

export const SPRINGS = {
  stiff: { type: "spring" as const, stiffness: 350, damping: 28 },
  smooth: { type: "spring" as const, stiffness: 300, damping: 30 },
  height: { type: "spring" as const, visualDuration: 0.35, bounce: 0.12 },
};

const CARD = { offsetY: 16, spring: SPRINGS.stiff };
const STAGES = [TIMING.wallet, TIMING.token, TIMING.curve, TIMING.table, TIMING.rest];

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
              {c}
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
