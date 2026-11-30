"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BellRing, Check, Loader2 } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate } from "@/lib/utils";

export type NotificationItem = {
  id: string;
  title: string;
  body: string;
  category: string;
  link: string | null;
  is_read: number;
  created_at: string;
};

function safeHref(link: string): { href: string; external: boolean } | null {
  if (link.startsWith("/") && !link.startsWith("//")) return { href: link, external: false };
  if (/^https?:\/\//.test(link)) return { href: link, external: true };
  return null;
}

export function NotificationList({ items }: { items: NotificationItem[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function markRead(id: string) {
    setBusyId(id);
    setError("");
    try {
      const response = await fetch(`/api/notifications/${encodeURIComponent(id)}`, { method: "PATCH" });
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        throw new Error(data.error || "Gagal menandai notifikasi.");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusyId(null);
    }
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={BellRing}
        title="Belum ada notifikasi"
        description="Notifikasi dari sekolah akan muncul di halaman ini setelah dikirim administrator."
      />
    );
  }

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-danger">{error}</p>}
      {items.map((item) => {
        const target = item.link ? safeHref(item.link) : null;
        const unread = Number(item.is_read) !== 1;
        return (
          <article
            key={item.id}
            className={`surface-card p-5 ${unread ? "border-l-4 border-l-brand-blue" : ""}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-bold text-ink">{item.title}</h2>
                  <span className="rounded-full bg-navy-50 px-2 py-0.5 text-[10px] font-bold uppercase text-navy-900">
                    {item.category}
                  </span>
                  {unread && (
                    <span className="rounded-full bg-brand-blue/10 px-2 py-0.5 text-[10px] font-bold text-brand-blue">
                      Baru
                    </span>
                  )}
                </div>
                <p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted">{item.body}</p>
                <p className="mt-3 text-[11px] text-muted">{formatDate(item.created_at)}</p>
              </div>
              {unread && (
                <button
                  type="button"
                  onClick={() => markRead(item.id)}
                  disabled={busyId === item.id}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-1.5 text-xs font-bold text-muted transition hover:border-brand-blue/40 hover:text-brand-blue disabled:opacity-50"
                >
                  {busyId === item.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  Tandai dibaca
                </button>
              )}
            </div>
            {target && (
              <p className="mt-3">
                {target.external ? (
                  <a
                    href={target.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-brand-blue hover:underline"
                  >
                    Buka tautan ↗
                  </a>
                ) : (
                  <Link href={target.href} className="text-xs font-bold text-brand-blue hover:underline">
                    Buka tautan →
                  </Link>
                )}
              </p>
            )}
          </article>
        );
      })}
    </div>
  );
}
