"use client";

/* ─────────────────────────────────────────────────────────
 * HERO VISUAL: THE GRAVEYARD
 *
 * 100 marks, one per 1% of launches. All start as living green dots, then the
 * dead ones settle into headstones in a scattered order; the few still trading
 * a day later stay green and breathe slowly. The number of living marks comes
 * from the data (share still trading 24 hours after launch), never hard-coded.
 *
 *    0ms   100 green dots (every launch starts alive)
 *  600ms   headstones start appearing, 15ms apart in scattered order (~1.5s)
 * ~2.1s    settled: the living few pulse slowly (texture tier, 3.2s loop)
 * Reduced motion: the settled frame only.
 * ───────────────────────────────────────────────────────── */

import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { MOTION } from "@/components/motion";

const CELLS = 100;
const DIE = { startMs: 600, staggerMs: 15 };

/** Deterministic scatter: the order marks die in, the same on server and client. */
const order = Array.from({ length: CELLS }, (_, i) => i).sort((a, b) => ((a * 37 + 11) % 101) - ((b * 37 + 11) % 101));
const rank = new Map(order.map((cell, r) => [cell, r]));

/** Spread the living marks across the grid rather than bunching them. */
function livingCells(alive: number): Set<number> {
  const picks = [37, 82, 14, 66, 51, 93, 28, 5, 71, 45];
  return new Set(picks.slice(0, Math.max(0, Math.min(alive, picks.length))));
}

export function Graveyard({ alive, label }: { alive: number; label: string }) {
  const reduce = useReducedMotion();
  const [settled, setSettled] = useState(false);
  const living = livingCells(alive);

  useEffect(() => {
    const t = setTimeout(() => setSettled(true), reduce ? 0 : DIE.startMs);
    return () => clearTimeout(t);
  }, [reduce]);

  const ease = `cubic-bezier(${MOTION.easeOut.join(",")})`;

  return (
    <figure className="m-0">
      <div role="img" aria-label={label} className="grid grid-cols-10 gap-x-[clamp(6px,1.2vw,14px)] gap-y-[clamp(8px,1.4vw,16px)]">
        {Array.from({ length: CELLS }, (_, i) => {
          const isAlive = living.has(i);
          const dead = settled && !isAlive;
          const delay = reduce ? 0 : (rank.get(i) ?? 0) * DIE.staggerMs;
          return (
            <svg key={i} viewBox="0 0 24 28" className="block h-auto w-full" aria-hidden>
              {/* Headstone: fades and rises in as the launch dies */}
              <path
                d="M5 26V11.5C5 7.36 8.13 4 12 4s7 3.36 7 7.5V26"
                fill="none"
                stroke="var(--ink-3)"
                strokeWidth="1.75"
                strokeLinecap="round"
                style={{
                  opacity: dead ? 1 : 0,
                  transform: dead ? "translateY(0)" : "translateY(4px)",
                  transition: `opacity ${MOTION.unit}s ${ease} ${delay}ms, transform ${MOTION.unit}s ${ease} ${delay}ms`,
                }}
              />
              <path
                d="M3 26h18"
                stroke="var(--ink-3)"
                strokeWidth="1.75"
                strokeLinecap="round"
                style={{ opacity: dead ? 1 : 0, transition: `opacity ${MOTION.unit}s ${ease} ${delay}ms` }}
              />
              {/* A halo marks the few still trading */}
              {isAlive && (
                <circle cx="12" cy="15" r="9.5" fill="none" stroke="var(--accent)" strokeWidth="1.25" opacity={settled ? 0.4 : 0} style={{ transition: `opacity ${MOTION.unit}s ${ease} ${DIE.startMs + 1500}ms` }} />
              )}
              {/* Life: a green dot that goes out, or stays and breathes */}
              <circle
                cx="12"
                cy="15"
                r={isAlive ? 6.5 : 4.5}
                fill="var(--accent)"
                className={isAlive && settled && !reduce ? "graveyard-breathe" : undefined}
                style={{
                  opacity: dead ? 0 : 1,
                  transform: dead ? "scale(0.4)" : "scale(1)",
                  transformOrigin: "12px 15px",
                  transition: `opacity ${MOTION.micro}s ${ease} ${delay}ms, transform ${MOTION.micro}s ${ease} ${delay}ms`,
                }}
              />
            </svg>
          );
        })}
      </div>
    </figure>
  );
}
