import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({
  schoolName = "SMK YP 79 Majalaya",
  compact = false,
  href = "/",
  inverse = false,
  className,
}: {
  schoolName?: string;
  compact?: boolean;
  href?: string;
  inverse?: boolean;
  className?: string;
}) {
  return (
    <Link href={href} className={cn("group flex items-center gap-3", className)}>
      <span className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-navy-900 shadow-soft ring-1 ring-white/20">
        <span className="absolute -right-3 -top-3 h-8 w-8 rounded-full bg-brand-sky/40 blur-[6px]" />
        <svg viewBox="0 0 44 44" className="relative h-9 w-9" aria-hidden="true">
          <path d="M8 31V14l14-6 14 6v17" fill="none" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8 31h28" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
          <text x="22" y="28" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff" fontFamily="Plus Jakarta Sans, sans-serif">
            79
          </text>
        </svg>
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className={cn("block text-[15px] font-extrabold tracking-tight", inverse ? "text-white" : "text-navy-900")}>
            {schoolName}
          </span>
          <span className={cn("block text-[10px] font-semibold uppercase tracking-[0.16em]", inverse ? "text-white/60" : "text-muted")}>
            Pusat Kreativitas &amp; Keterampilan
          </span>
        </span>
      )}
    </Link>
  );
}
