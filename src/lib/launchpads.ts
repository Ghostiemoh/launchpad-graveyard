/**
 * Solana launchpad DEX ids, checked against /networks/solana/dexes on 7 Dec 2026.
 * The megafilter `dexes` param takes these ids (single network only).
 * Which ones make the final board is decided by launch volume on day 2.
 */
export const LAUNCHPADS = [
  { id: "pump-fun", name: "Pump.fun" },
  { id: "letsbonk-fun", name: "letsbonk.fun" },
  { id: "raydium-launchlab", name: "Raydium LaunchLab" },
  { id: "meteora-dbc", name: "Meteora DBC" },
  { id: "bags-fm", name: "Bags.fm" },
  { id: "boop-fun", name: "Boop.fun" },
  { id: "moonshot", name: "Moonshot" },
  { id: "moonit", name: "Moonit" },
  { id: "heaven", name: "Heaven" },
] as const;

export type LaunchpadId = (typeof LAUNCHPADS)[number]["id"];
