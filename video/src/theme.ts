import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

export const C = {
  plane: "#060908",
  surface: "#0D1412",
  raised: "#121B18",
  ink1: "#F1F6F4",
  ink2: "#98A19D",
  ink3: "#7A837F",
  accent: "#63EFB3",
  accentSoft: "rgba(99,239,179,0.14)",
  hairline: "rgba(241,246,244,0.09)",
};

export const SANS = "Space Grotesk";
export const MONO = "Space Mono";

export const FPS = 30;
/** Seconds to frames. */
export const s = (sec: number) => Math.round(sec * FPS);

/** Brand easing: cubic-bezier(0.22, 1, 0.36, 1), no overshoot. */
export const easeOut = (t: number) => {
  // Newton-free approximation of the brand curve; close enough for motion.
  const x = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - x, 3.4);
};

export const fontsReady = Promise.all([
  loadFont({ family: SANS, url: staticFile("fonts/SpaceGrotesk-Regular.woff"), weight: "400" }),
  loadFont({ family: SANS, url: staticFile("fonts/SpaceGrotesk-Bold.woff"), weight: "700" }),
  loadFont({ family: MONO, url: staticFile("fonts/SpaceMono-Regular.woff"), weight: "400" }),
]);
