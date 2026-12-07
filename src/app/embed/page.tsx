import type { Metadata } from "next";
import { SurvivalChart } from "@/components/SurvivalChart";
import { buildBoard } from "@/lib/board";
import { loadSiteData } from "@/lib/load";

export const metadata: Metadata = {
  title: "Solana launchpad survival curve · Launchpad Graveyard",
  robots: { index: false },
};

/** Chart-only view for iframes in newsletters and blogs. Rebuilt with every data run, so embeds stay current. */
export default async function Embed() {
  const { cohorts } = await loadSiteData();
  const board = buildBoard(cohorts);

  return (
    <main className="flex w-full flex-col gap-3 p-4">
      <h1 className="text-base font-semibold text-[var(--ink-1)]">Share of Solana launches still alive, by days since launch</h1>
      {board.rows.length > 0 ? (
        <SurvivalChart rows={board.rows} />
      ) : (
        <p className="text-sm text-[var(--ink-2)]">No data yet.</p>
      )}
      <p className="text-xs text-[var(--ink-2)]">
        <a className="cursor-pointer text-[var(--ink-1)] underline underline-offset-4" href="/" target="_blank" rel="noreferrer">
          Launchpad Graveyard
        </a>{" "}
        · Data provided by{" "}
        <a className="cursor-pointer text-[var(--ink-1)] underline underline-offset-4" href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
          CoinGecko
        </a>
      </p>
    </main>
  );
}
