"use client";

import { useState } from "react";

const SITE = "https://lpgy.ghostiemoh.com";

/** Post to X and copy-link buttons for a page on this site. */
export function ShareButtons({ path, text }: { path: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const url = `${SITE}${path}`;
  const intent = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
  return (
    <div className="flex flex-wrap gap-3">
      <a
        href={intent}
        target="_blank"
        rel="noreferrer"
        className="cursor-pointer rounded-full bg-[var(--ink-1)] px-5 py-2.5 text-sm font-medium text-[var(--surface)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97]"
      >
        Post on X
      </a>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 1_600);
        }}
        className="cursor-pointer rounded-full border border-[var(--hairline)] px-5 py-2.5 text-sm text-[var(--ink-1)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97]"
      >
        {copied ? "Link copied" : "Copy link"}
      </button>
    </div>
  );
}
