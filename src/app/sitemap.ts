import type { MetadataRoute } from "next";
import { getPublicNews, getPublicPrograms } from "@/lib/services/public-content";

export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const [programs, news] = await Promise.all([getPublicPrograms(), getPublicNews(50)]);
  const now = new Date();

  const staticRoutes = [
    "/",
    "/profil",
    "/program-keahlian",
    "/akademik",
    "/berita",
    "/prestasi",
    "/galeri",
    "/ppdb",
    "/kontak",
    "/login",
  ].map((path) => ({ url: `${base}${path}`, lastModified: now, priority: path === "/" ? 1 : 0.7 }));

  return [
    ...staticRoutes,
    ...programs.map((program) => ({
      url: `${base}/program-keahlian/${program.slug}`,
      lastModified: now,
      priority: 0.6,
    })),
    ...news.map((item) => ({
      url: `${base}/berita/${item.slug}`,
      lastModified: item.published_at ? new Date(item.published_at) : now,
      priority: 0.5,
    })),
  ];
}
