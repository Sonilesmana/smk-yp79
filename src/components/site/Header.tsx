"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { Logo } from "@/components/site/Logo";
import { cn } from "@/lib/utils";

const links = [
  { href: "/", label: "Beranda" },
  { href: "/profil", label: "Profil" },
  { href: "/program-keahlian", label: "Program Keahlian" },
  { href: "/akademik", label: "Akademik" },
  { href: "/berita", label: "Berita" },
  { href: "/prestasi", label: "Prestasi" },
  { href: "/galeri", label: "Galeri" },
  { href: "/ppdb", label: "PPDB" },
  { href: "/kontak", label: "Kontak" },
];

export function Header({ schoolName }: { schoolName: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full border-b transition-all duration-300",
        scrolled
          ? "border-line bg-white/95 shadow-soft backdrop-blur-md"
          : "border-transparent bg-white",
      )}
    >
      <div className="container-page flex h-[72px] items-center justify-between gap-4">
        <Logo schoolName={schoolName} />

        <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Navigasi utama">
          {links.map((link) => {
            const active =
              link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "relative rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors",
                  active
                    ? "text-brand-blue"
                    : "text-muted hover:bg-navy-50 hover:text-navy-900",
                )}
              >
                {link.label}
                {active && (
                  <span className="absolute inset-x-3 -bottom-[13px] h-0.5 rounded-full bg-brand-blue" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="hidden items-center gap-1.5 rounded-xl border border-line bg-white px-4 py-2.5 text-[13px] font-bold text-navy-900 transition hover:border-navy-300 hover:bg-navy-50 sm:inline-flex"
          >
            Login
            <ArrowUpRight className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-white text-navy-900 xl:hidden"
            aria-label={open ? "Tutup menu" : "Buka menu"}
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-line bg-white xl:hidden">
          <nav className="container-page grid max-h-[70vh] grid-cols-2 gap-1 overflow-y-auto py-4 sm:grid-cols-3" aria-label="Navigasi mobile">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "rounded-xl px-3 py-2.5 text-sm font-semibold",
                  pathname === link.href
                    ? "bg-navy-50 text-brand-blue"
                    : "text-muted hover:bg-navy-50 hover:text-navy-900",
                )}
              >
                {link.label}
              </Link>
            ))}
            <Link href="/login" className="rounded-xl bg-navy-900 px-3 py-2.5 text-center text-sm font-bold text-white">
              Login
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
