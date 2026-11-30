import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays } from "lucide-react";
import sanitizeHtml from "sanitize-html";
import { PageHero } from "@/components/site/PageHero";
import { PlaceholderBadge } from "@/components/site/PlaceholderBadge";
import { getPublicNews, getPublicNewsBySlug } from "@/lib/services/public-content";
import { formatDate } from "@/lib/utils";

export async function generateStaticParams() {
  const news = await getPublicNews(50);
  return news.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const news = await getPublicNewsBySlug(slug);
  return {
    title: news?.title || "Berita",
    description: news?.seo_description || news?.summary,
  };
}

export default async function NewsDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const news = await getPublicNewsBySlug(slug);
  if (!news) notFound();

  return (
    <>
      <PageHero
        eyebrow={news.category_name || "Berita"}
        title={news.title}
        description={news.summary}
      />
      <article className="container-page section max-w-4xl">
        <Link href="/berita" className="inline-flex items-center gap-2 text-sm font-bold text-brand-blue">
          <ArrowLeft className="h-4 w-4" /> Kembali ke berita
        </Link>
        <div className="mt-6 flex flex-wrap items-center gap-3 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-4 w-4" /> {formatDate(news.published_at)}
          </span>
          <span className="rounded-full bg-navy-50 px-2.5 py-1 font-bold text-navy-900">
            {news.category_name || "Umum"}
          </span>
          <PlaceholderBadge show={Boolean(news.is_placeholder)} />
        </div>
        <div className="prose-school mt-8 rounded-3xl border border-line bg-white p-6 sm:p-10">
          <div
            dangerouslySetInnerHTML={{
              __html: sanitizeHtml(news.content, {
                allowedTags: ["p", "br", "strong", "em", "u", "h2", "h3", "ul", "ol", "li", "a", "blockquote", "img", "figure", "figcaption"],
                allowedAttributes: { a: ["href", "target", "rel"], img: ["src", "alt"] },
                allowedSchemes: ["http", "https"],
              }),
            }}
          />
        </div>
        <p className="mt-4 text-xs text-muted">
          Konten berita ini dikelola melalui Dashboard → Berita.
        </p>
      </article>
    </>
  );
}
