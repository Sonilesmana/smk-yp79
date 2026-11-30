import type { Metadata } from "next";
import { NewsCard } from "@/components/site/Cards";
import { PageHero } from "@/components/site/PageHero";
import { EmptyState } from "@/components/ui/EmptyState";
import { getPublicNews } from "@/lib/services/public-content";

export const metadata: Metadata = { title: "Berita" };

export default async function BeritaPage() {
  const news = await getPublicNews(24);
  return (
    <>
      <PageHero
        eyebrow="Berita"
        title="Kabar terkini sekolah"
        description="Berita dan pengumuman yang dipublikasikan oleh sekolah."
      />
      <div className="container-page section">
        {news.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {news.map((item) => (
              <NewsCard key={item.id} news={item} />
            ))}
          </div>
        ) : (
          <EmptyState title="Belum ada berita" description="Berita akan tampil setelah dipublikasikan oleh admin." />
        )}
      </div>
    </>
  );
}
