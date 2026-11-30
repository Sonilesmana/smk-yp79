import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, Trophy } from "lucide-react";
import { PlaceholderBadge } from "@/components/site/PlaceholderBadge";
import { cn, formatDate, parseList } from "@/lib/utils";
import type { Achievement, NewsItem, Program } from "@/types";

export function ProgramCard({ program }: { program: Program }) {
  const competencies = parseList(program.competencies).slice(0, 3);
  return (
    <article className="group surface-card overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-lift">
      <div className="relative aspect-[16/10] overflow-hidden bg-navy-50">
        {program.image_url && (
          <Image
            src={program.image_url}
            alt={program.name}
            fill
            unoptimized
            sizes="(max-width: 768px) 100vw, 33vw"
            className="object-cover transition duration-500 group-hover:scale-105"
          />
        )}
      </div>
      <div className="p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="rounded-full bg-navy-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-navy-900">
            Program Keahlian
          </span>
          <PlaceholderBadge show={Boolean(program.is_placeholder)} />
        </div>
        <h3 className="text-base font-bold leading-snug text-ink">{program.name}</h3>
        <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted">{program.description}</p>
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {competencies.map((item) => (
            <li key={item} className="rounded-lg bg-canvas px-2 py-1 text-[11px] font-medium text-muted">
              {item}
            </li>
          ))}
        </ul>
        <Link
          href={`/program-keahlian/${program.slug}`}
          className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-brand-blue hover:text-navy-900"
        >
          Lihat detail <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Link>
      </div>
    </article>
  );
}

export function NewsCard({ news }: { news: NewsItem }) {
  return (
    <article className="group surface-card overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-lift">
      <div className="relative aspect-[16/10] overflow-hidden bg-navy-50">
        {news.thumbnail_url && (
          <Image
            src={news.thumbnail_url}
            alt={news.title}
            fill
            unoptimized
            sizes="(max-width: 768px) 100vw, 33vw"
            className="object-cover transition duration-500 group-hover:scale-105"
          />
        )}
      </div>
      <div className="p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-brand-blue/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-brand-blue">
            {news.category_name || "Umum"}
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] text-muted">
            <CalendarDays className="h-3.5 w-3.5" /> {formatDate(news.published_at)}
          </span>
          <PlaceholderBadge show={Boolean(news.is_placeholder)} />
        </div>
        <h3 className="line-clamp-2 text-base font-bold leading-snug text-ink">{news.title}</h3>
        <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted">{news.summary}</p>
        <Link
          href={`/berita/${news.slug}`}
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-brand-blue hover:text-navy-900"
        >
          Baca selengkapnya <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>
    </article>
  );
}

export function AchievementCard({ achievement, compact = false }: { achievement: Achievement; compact?: boolean }) {
  return (
    <article className={cn("surface-card flex gap-4 p-4", compact && "items-center")}>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-warning/10 text-warning">
        <Trophy className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wide text-brand-blue">
            {achievement.category}
          </span>
          {achievement.level && (
            <span className="text-[10px] font-semibold text-muted">• {achievement.level}</span>
          )}
          <PlaceholderBadge show={Boolean(achievement.is_placeholder)} />
        </div>
        <h3 className="mt-1 truncate text-sm font-bold text-ink">{achievement.title}</h3>
        <p className="mt-0.5 truncate text-xs text-muted">
          {achievement.achieved_by} {achievement.event_name && `— ${achievement.event_name}`}
        </p>
      </div>
    </article>
  );
}
