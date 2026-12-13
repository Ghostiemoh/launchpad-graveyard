import type { Metadata } from "next";
import { Space_Grotesk, Space_Mono } from "next/font/google";
import { AmbientBackground } from "@/components/AmbientBackground";
import "./globals.css";

// Brand type (brand.md): Space Grotesk for text and display, Space Mono for numbers and labels.
const sans = Space_Grotesk({
  variable: "--font-brand-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const mono = Space_Mono({
  variable: "--font-brand-mono",
  subsets: ["latin"],
  weight: ["400", "700"],
});

// Share cards need an absolute URL.
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://lpgy.ghostiemoh.com";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Launchpad Graveyard: how many Solana launches survive",
  description:
    "Survival rate of tokens launched on pump.fun, Meteora DBC, Raydium LaunchLab and other Solana launchpads, by days since launch. Data from CoinGecko.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${mono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AmbientBackground />
        {children}
      </body>
    </html>
  );
}
