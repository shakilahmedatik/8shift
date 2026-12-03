import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/programs", "/library", "/leaderboard", "/blueprint", "/generate"],
        disallow: ["/admin", "/api/"],
      },
    ],
    sitemap: "https://8shift.shatik.me/sitemap.xml",
    host: "https://8shift.shatik.me",
  };
}
