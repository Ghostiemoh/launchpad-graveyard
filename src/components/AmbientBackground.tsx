"use client";

import { useEffect, useState } from "react";

/**
 * Slow drifting glows behind the page (texture tier in docs/MOTION.md).
 * Pure CSS; this component only pauses the drift while the tab is hidden.
 * Reduced motion is handled in globals.css (no animation at all).
 */
export function AmbientBackground() {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const sync = () => setPaused(document.hidden);
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  return (
    <div aria-hidden className="ambient" data-paused={paused}>
      <span className="a" />
      <span className="b" />
      <span className="c" />
    </div>
  );
}
