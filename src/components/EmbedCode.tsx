"use client";

import { useState, useSyncExternalStore } from "react";

const noSubscribe = () => () => {};

/** Copyable iframe snippet. The origin is read in the browser, so it is always the deployed address. */
export function EmbedCode() {
  // Empty on the server, the real origin in the browser; hydration-safe.
  const origin = useSyncExternalStore(noSubscribe, () => window.location.origin, () => "");
  const [copied, setCopied] = useState(false);

  const code = `<iframe src="${origin}/embed" title="Solana launchpad survival curve" width="100%" height="520" style="border:0;border-radius:16px" loading="lazy"></iframe>`;

  async function copy() {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="flex flex-col gap-3">
      <pre className="overflow-x-auto rounded-2xl border border-[var(--hairline)] bg-[var(--plane)] p-4 text-xs leading-relaxed text-[var(--ink-2)]">
        <code>{origin ? code : "Loading…"}</code>
      </pre>
      <button
        type="button"
        onClick={copy}
        disabled={!origin}
        className="min-h-11 cursor-pointer self-start rounded-full border border-[var(--hairline)] bg-[oklch(0.97_0.006_170/0.04)] px-4 py-2 text-sm text-[var(--ink-1)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[oklch(0.97_0.006_170/0.08)] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span aria-live="polite">{copied ? "Copied" : "Copy embed code"}</span>
      </button>
    </div>
  );
}
