"use client";

import { useState, type FormEvent } from "react";
import { AnimatedHeight } from "@/components/motion";
import { int, pct } from "@/lib/format";
import type { TokenOdds } from "@/lib/odds";
import type { AliveRule, TokenSnapshot } from "@/lib/survival";

interface Result {
  token: {
    mint: string;
    name: string | null;
    symbol: string | null;
    launchpad: string | null;
    launchpadName: string | null;
    launchedAt: string | null;
    ageDays: number | null;
    alive: boolean;
    status: "alive" | "dead" | "too-new";
    snapshot: TokenSnapshot;
  };
  rule: AliveRule;
  tracked: boolean;
  odds: TokenOdds | null;
}

const usd = (n: number) => `$${int(Math.round(n))}`;

function age(days: number): string {
  if (days < 1) return `${Math.max(1, Math.round(days * 24))} hours`;
  const d = Math.floor(days);
  return `${d} day${d === 1 ? "" : "s"}`;
}

function Check({ ok, label, value }: { ok: boolean; label: string; value: string }) {
  return (
    <li className="flex items-center justify-between gap-3 text-sm">
      <span className="flex items-center gap-2 text-[var(--ink-2)]">
        <span aria-hidden className={ok ? "text-[var(--good)]" : "text-[var(--critical)]"}>
          {ok ? "✓" : "✕"}
        </span>
        {label}
      </span>
      <span className="tabular-nums text-[var(--ink-1)]">
        {value}
        <span className="sr-only">{ok ? " (passes)" : " (fails)"}</span>
      </span>
    </li>
  );
}

export function TokenLookup() {
  const [mint, setMint] = useState("");
  const [state, setState] = useState<{ status: "idle" | "loading" } | { status: "error"; message: string } | { status: "done"; result: Result }>({
    status: "idle",
  });

  async function lookup(e: FormEvent) {
    e.preventDefault();
    const m = mint.trim();
    if (!m) return;
    setState({ status: "loading" });
    try {
      const res = await fetch(`/api/odds?mint=${encodeURIComponent(m)}`);
      const body = await res.json();
      if (!res.ok) setState({ status: "error", message: body.error ?? "Lookup failed." });
      else setState({ status: "done", result: body as Result });
    } catch {
      setState({ status: "error", message: "Network error. Try again." });
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={lookup} className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="mint" className="sr-only">
          Solana token address
        </label>
        <input
          id="mint"
          value={mint}
          onChange={(e) => setMint(e.target.value)}
          placeholder="Paste a Solana token address"
          spellCheck={false}
          autoComplete="off"
          className="min-w-0 flex-1 rounded-full border border-[var(--hairline)] bg-[var(--plane)] px-5 py-3 font-mono text-sm text-[var(--ink-1)] placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={state.status === "loading" || !mint.trim()}
          className="cursor-pointer rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-[var(--on-accent)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:brightness-110 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {state.status === "loading" ? "Checking…" : "Check odds"}
        </button>
      </form>

      <AnimatedHeight>
        <div aria-live="polite">
          {state.status === "error" && <p className="text-sm text-[var(--critical)]">{state.message}</p>}
          {state.status === "done" && <ResultCard key={state.result.token.mint} r={state.result} />}
        </div>
      </AnimatedHeight>
    </div>
  );
}

function ResultCard({ r }: { r: Result }) {
  const { token, rule, odds } = r;
  const s = token.snapshot;
  const title = token.symbol ? `${token.name ?? token.symbol} (${token.symbol})` : (token.name ?? `${token.mint.slice(0, 6)}…`);

  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-[var(--hairline)] bg-[var(--plane)] p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-lg font-semibold text-[var(--ink-1)]">{title}</p>
          <p className="text-sm text-[var(--ink-2)]">
            {token.launchpadName ? `Launched on ${token.launchpadName}` : "Not launched on a tracked launchpad"}
            {token.ageDays !== null && ` · ${age(token.ageDays)} ago`}
            {s.graduated && " · graduated"}
          </p>
        </div>
        <p
          className={`flex items-center gap-2 font-medium ${
            token.status === "alive" ? "text-[var(--good)]" : token.status === "dead" ? "text-[var(--critical)]" : "text-[var(--ink-2)]"
          }`}
        >
          <span aria-hidden>{token.status === "alive" ? "●" : token.status === "dead" ? "○" : "◐"}</span>
          {token.status === "alive" ? "Alive" : token.status === "dead" ? "Dead" : "Too new to call"}
        </p>
      </div>

      <ul className="flex flex-col gap-2">
        <Check ok={s.trades24h >= rule.minTrades24h} label={`Trades, 24h (needs ${rule.minTrades24h})`} value={int(s.trades24h)} />
        <Check ok={s.volume24hUsd >= rule.minVolume24hUsd} label={`Volume, 24h (needs ${usd(rule.minVolume24hUsd)})`} value={usd(s.volume24hUsd)} />
        <Check ok={s.totalReserveUsd >= rule.minLiquidityUsd} label={`Liquidity (needs ${usd(rule.minLiquidityUsd)})`} value={usd(s.totalReserveUsd)} />
      </ul>

      <Odds r={r} odds={odds} />
      <a
        href={`/t/${token.mint}`}
        className="w-fit cursor-pointer rounded-full border border-[var(--hairline)] px-4 py-2 text-sm text-[var(--ink-1)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97]"
      >
        {token.status === "dead" ? "See its death certificate →" : "Hold or exit? See its odds for the next 24 hours →"}
      </a>
      <p className="text-xs text-[var(--ink-3)]">Analytics, not investment advice. Data from CoinGecko, refreshed every 5 minutes.</p>
    </div>
  );
}

function Odds({ r, odds }: { r: Result; odds: TokenOdds | null }) {
  const pad = r.token.launchpadName;
  if (!r.token.launchpad) return null;
  if (!r.tracked || !odds) {
    return <p className="text-sm text-[var(--ink-2)]">{pad} has too few launches in our data to give odds.</p>;
  }
  if (odds.basis === "already-dead") {
    return <p className="text-sm text-[var(--ink-2)]">It already counts as dead by the rule above, so there are no odds to give.</p>;
  }
  if (odds.curve.length === 0) {
    return <p className="text-sm text-[var(--ink-2)]">It is older than the days we track for {pad} so far.</p>;
  }

  const reached = Math.floor(r.token.ageDays ?? 0);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-[var(--ink-2)]">
        {odds.basis === "from-launch"
          ? `Of ${pad} launches, the share still alive at each day:`
          : `Of ${pad} tokens still alive at day ${reached}, the share still alive later:`}
      </p>
      <ul className="flex flex-col gap-2">
        {odds.curve.map((c) => (
          <li key={c.day} className="grid grid-cols-[4.5rem_1fr_3.5rem] items-center gap-x-3 gap-y-0.5 text-sm sm:grid-cols-[4.5rem_1fr_3.5rem_9rem]">
            <span className="text-[var(--ink-2)]">Day {c.day}</span>
            <span className="h-2 overflow-hidden rounded-full bg-[var(--track)]">
              <span className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${Math.max(1, c.probability * 100)}%` }} />
            </span>
            <span className="text-right tabular-nums text-[var(--ink-1)]">{pct(c.probability)}</span>
            <span className="col-span-3 text-xs text-[var(--ink-3)] sm:col-span-1 sm:text-right">
              {c.source === "measured" ? `measured on ${int(c.tokens ?? 0)} tokens` : "estimate from curve"}
            </span>
          </li>
        ))}
      </ul>
      {!odds.measuredAny && odds.basis === "given-alive-now" && (
        <p className="text-xs text-[var(--ink-3)]">
          Measured odds, from following the same tokens across runs, replace these estimates as each cohort ages.
        </p>
      )}
      {odds.flatTail && (
        <p className="text-xs text-[var(--ink-2)]">
          In today&apos;s data the {pad} curve stops falling after day {reached}: the few tokens alive this long mostly stay alive. Each
          age comes from a different launch day for now; follow-ups of the same tokens will sharpen this as the data matures.
        </p>
      )}
    </div>
  );
}
