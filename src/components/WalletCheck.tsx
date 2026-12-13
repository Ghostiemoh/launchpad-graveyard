"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { getWallets } from "@wallet-standard/app";
import type { Wallet } from "@wallet-standard/base";
import { StandardConnect, type StandardConnectFeature } from "@wallet-standard/features";
import { AnimatedHeight, StaggerRow } from "@/components/motion";
import { int, pct } from "@/lib/format";
import type { WalletAssessment, WalletToken } from "@/lib/wallet";

/* ---------- Wallet Standard discovery (read-only: we only ask for the address) ---------- */

const NONE: readonly Wallet[] = [];
let cached: readonly Wallet[] = NONE;

const isSolanaConnectable = (w: Wallet) => StandardConnect in w.features && w.chains.some((c) => c.startsWith("solana:"));

function refresh() {
  cached = getWallets().get().filter(isSolanaConnectable);
}

function subscribe(onChange: () => void) {
  const api = getWallets();
  refresh();
  const offRegister = api.on("register", () => {
    refresh();
    onChange();
  });
  const offUnregister = api.on("unregister", () => {
    refresh();
    onChange();
  });
  return () => {
    offRegister();
    offUnregister();
  };
}

const useSolanaWallets = () => useSyncExternalStore(subscribe, () => cached, () => NONE);
const noSubscribe = () => () => {};

/* ---------- Formatting ---------- */

const money = (n: number) =>
  n >= 1 ? `$${int(Math.round(n))}` : n >= 0.01 ? `$${n.toFixed(2)}` : n > 0 ? "<$0.01" : "$0";

function age(days: number | null): string {
  if (days === null) return "age unknown";
  if (days < 1) return `${Math.max(1, Math.round(days * 24))}h old`;
  return `${Math.floor(days)}d old`;
}

const STATUS = {
  alive: { icon: "●", label: "Alive", cls: "text-[var(--good)]" },
  dead: { icon: "○", label: "Dead", cls: "text-[var(--critical)]" },
  "too-new": { icon: "◐", label: "Too new", cls: "text-[var(--ink-2)]" },
} as const;

/* ---------- Component ---------- */

type State =
  | { status: "idle" }
  | { status: "loading"; owner: string }
  | { status: "error"; message: string }
  | { status: "done"; wallet: WalletAssessment };

export function WalletCheck() {
  const wallets = useSolanaWallets();
  const origin = useSyncExternalStore(noSubscribe, () => window.location.origin, () => "");
  const [address, setAddress] = useState("");
  const [state, setState] = useState<State>({ status: "idle" });

  async function check(owner: string) {
    setState({ status: "loading", owner });
    try {
      const res = await fetch(`/api/wallet?owner=${encodeURIComponent(owner)}`);
      const body = await res.json();
      if (!res.ok) setState({ status: "error", message: body.error ?? "Wallet check failed." });
      else setState({ status: "done", wallet: body as WalletAssessment });
    } catch {
      setState({ status: "error", message: "Network error. Try again." });
    }
  }

  async function connect(w: Wallet) {
    try {
      const feature = w.features[StandardConnect] as StandardConnectFeature[typeof StandardConnect];
      const { accounts } = await feature.connect();
      const owner = accounts.find((a) => a.chains.some((c) => c.startsWith("solana:")))?.address ?? accounts[0]?.address;
      if (!owner) return setState({ status: "error", message: `${w.name} didn't share an address.` });
      setAddress(owner);
      await check(owner);
    } catch {
      setState({ status: "error", message: `Connection to ${w.name} was cancelled.` });
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (address.trim()) void check(address.trim());
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        {wallets.map((w) => (
          <button
            key={w.name}
            type="button"
            onClick={() => connect(w)}
            disabled={state.status === "loading"}
            className="flex cursor-pointer items-center gap-2 rounded-full border border-[var(--hairline)] bg-[oklch(0.97_0.006_170/0.04)] px-4 py-2 text-sm text-[var(--ink-1)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[oklch(0.97_0.006_170/0.08)] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={w.icon} alt="" width={18} height={18} className="rounded" />
            Connect {w.name}
          </button>
        ))}
        {wallets.length === 0 && (
          <p className="text-sm text-[var(--ink-2)]">No Solana wallet extension found in this browser. Paste an address instead.</p>
        )}
      </div>

      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="owner" className="sr-only">
          Solana wallet address
        </label>
        <input
          id="owner"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Or paste any Solana wallet address"
          spellCheck={false}
          autoComplete="off"
          className="min-w-0 flex-1 rounded-full border border-[var(--hairline)] bg-[var(--plane)] px-5 py-3 font-mono text-sm text-[var(--ink-1)] placeholder:text-[var(--ink-3)] focus:border-[var(--accent)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={state.status === "loading" || !address.trim()}
          className="cursor-pointer rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-[var(--on-accent)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:brightness-110 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {state.status === "loading" ? "Checking…" : "Check wallet"}
        </button>
      </form>
      <p className="text-xs text-[var(--ink-3)]">Read-only. Connecting only shares your public address; nothing is ever signed.</p>

      <AnimatedHeight>
        <div aria-live="polite">
          {state.status === "loading" && <p className="text-sm text-[var(--ink-2)]">Reading holdings from Solana and scoring them…</p>}
          {state.status === "error" && <p className="text-sm text-[var(--critical)]">{state.message}</p>}
          {state.status === "done" && <WalletResult key={state.wallet.owner} w={state.wallet} origin={origin} />}
        </div>
      </AnimatedHeight>
    </div>
  );
}

function WalletResult({ w, origin }: { w: WalletAssessment; origin: string }) {
  const s = w.summary;
  const judged = s.alive + s.dead;
  if (w.launchpadTokens === 0) {
    return <p className="text-sm text-[var(--ink-2)]">No launchpad tokens in this wallet ({int(w.tokensHeld)} tokens held).</p>;
  }

  const headline =
    judged > 0
      ? `${s.dead} of ${judged} launchpad tokens in this wallet are dead${s.valueDeadUsd >= 0.01 ? `, holding ${money(s.valueDeadUsd)}` : ""}.`
      : "Every launchpad token here is under a day old.";
  const shareText = `${s.dead} of my ${judged} launchpad tokens are dead. Check your wallet's graveyard:`;
  // The receipt page carries this wallet's own share image.
  const shareUrl = `https://x.com/intent/post?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(`${origin}/w/${w.owner}`)}`;

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-[var(--hairline)] bg-[var(--plane)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-lg font-semibold text-[var(--ink-1)]">{headline}</p>
          <p className="text-sm text-[var(--ink-2)]">
            {s.alive} alive{s.valueAliveUsd >= 0.01 ? ` (${money(s.valueAliveUsd)})` : ""} · {s.dead} dead
            {s.tooNew > 0 ? ` · ${s.tooNew} too new to call` : ""}
            {w.launchpadTokens > w.tokens.length ? ` · showing the ${w.tokens.length} largest of ${w.launchpadTokens}` : ""}
          </p>
        </div>
        {origin && judged > 0 && (
          <a
            href={shareUrl}
            target="_blank"
            rel="noreferrer"
            className="cursor-pointer rounded-full border border-[var(--hairline)] bg-[oklch(0.97_0.006_170/0.04)] px-4 py-2 text-sm text-[var(--ink-1)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[oklch(0.97_0.006_170/0.08)] active:scale-[0.97]"
          >
            Share on X
          </a>
        )}
      </div>

      <ul className="flex flex-col divide-y divide-[var(--hairline)]">
        {w.tokens.map((t, i) => (
          <StaggerRow key={t.mint} index={i}>
            <TokenRow t={t} />
          </StaggerRow>
        ))}
      </ul>
      <p className="text-xs text-[var(--ink-3)]">Analytics, not investment advice. Data from CoinGecko and Solana, refreshed every 5 minutes.</p>
    </div>
  );
}

function TokenRow({ t }: { t: WalletToken }) {
  const st = STATUS[t.status];
  const next = t.odds?.curve[0];
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-3 text-sm sm:grid-cols-[1fr_7rem_6rem_9rem]">
      <div className="min-w-0">
        <a
          href={`/t/${t.mint}`}
          className="block cursor-pointer truncate font-medium text-[var(--ink-1)] underline decoration-[var(--hairline)] underline-offset-4 hover:decoration-[var(--ink-2)]"
        >
          {t.symbol ?? t.name ?? `${t.mint.slice(0, 6)}…`}
        </a>
        <p className="truncate text-xs text-[var(--ink-2)]">
          {t.launchpadName ?? "Unknown launchpad"} · {age(t.ageDays)}
          {t.snapshot.graduated ? " · graduated" : ""}
        </p>
      </div>
      <p className={`flex items-center gap-1.5 ${st.cls}`}>
        <span aria-hidden>{st.icon}</span>
        {st.label}
      </p>
      <p className="tabular-nums text-[var(--ink-1)] sm:text-right">{t.valueUsd === null ? "no price" : money(t.valueUsd)}</p>
      <p className="text-right text-xs text-[var(--ink-2)]">{next ? `${pct(next.probability)} alive at day ${next.day}` : ""}</p>
    </div>
  );
}
