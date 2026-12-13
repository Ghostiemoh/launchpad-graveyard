"use client";

import { useState } from "react";

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="min-h-11 cursor-pointer rounded-full border border-[var(--hairline)] bg-[oklch(0.97_0.006_170/0.04)] px-3 py-1.5 text-xs text-[var(--ink-1)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[oklch(0.97_0.006_170/0.08)] active:scale-[0.97]"
    >
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}
