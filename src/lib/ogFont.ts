import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Brand fonts for share images (next/og needs the raw font data). Read from
 * files bundled in the repo (src/assets/fonts, SIL OFL), so a card never
 * depends on a download. On any failure the image uses its default font.
 */
type OgFont = { name: string; data: Buffer; weight: 400 | 700; style: "normal" };

const FONT_DIR = join(process.cwd(), "src/assets/fonts");

async function font(file: string): Promise<Buffer | null> {
  try {
    return await readFile(join(FONT_DIR, file));
  } catch {
    return null;
  }
}

export async function brandFonts(): Promise<OgFont[]> {
  const [bold, regular, mono] = await Promise.all([
    font("SpaceGrotesk-Bold.woff"),
    font("SpaceGrotesk-Regular.woff"),
    font("SpaceMono-Regular.woff"),
  ]);
  const fonts: OgFont[] = [];
  if (bold) fonts.push({ name: "Space Grotesk", data: bold, weight: 700, style: "normal" });
  if (regular) fonts.push({ name: "Space Grotesk", data: regular, weight: 400, style: "normal" });
  if (mono) fonts.push({ name: "Space Mono", data: mono, weight: 400, style: "normal" });
  return fonts;
}

/** Brand colours for share images (hex: next/og doesn't read oklch). */
export const OG = {
  plane: "#060908",
  surface: "#0D1412",
  ink1: "#F1F6F4",
  ink2: "#98A19D",
  ink3: "#7A837F",
  accent: "#63EFB3",
  glow: "radial-gradient(900px 520px at 8% -12%, rgba(99,239,179,0.14), transparent 60%), #060908",
};
