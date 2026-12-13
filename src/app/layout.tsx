import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AmbientBackground } from "@/components/AmbientBackground";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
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
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AmbientBackground />
        {children}
      </body>
    </html>
  );
}
