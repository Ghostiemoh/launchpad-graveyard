import type { MetadataRoute } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://lpgy.ghostiemoh.com";

/** The two fixed pages. Token and wallet pages are made on demand, so they are left out. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: siteUrl, changeFrequency: "daily", priority: 1 },
    { url: `${siteUrl}/report`, changeFrequency: "daily", priority: 0.8 },
  ];
}
