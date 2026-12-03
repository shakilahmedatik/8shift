import type { MetadataRoute } from "next";

const BASE_URL = "https://8shift.shatik.me";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    { path: "", changeFrequency: "weekly" as const, priority: 1.0 },
    { path: "/programs", changeFrequency: "weekly" as const, priority: 0.9 },
    { path: "/library", changeFrequency: "weekly" as const, priority: 0.9 },
    { path: "/leaderboard", changeFrequency: "daily" as const, priority: 0.8 },
    { path: "/generate", changeFrequency: "monthly" as const, priority: 0.7 },
    { path: "/blueprint", changeFrequency: "monthly" as const, priority: 0.7 },
  ];

  return routes.map((r) => ({
    url: `${BASE_URL}${r.path}`,
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));
}
