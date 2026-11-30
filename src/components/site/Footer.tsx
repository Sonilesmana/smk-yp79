import Link from "next/link";
import {
  ArrowUpRight,
  Facebook,
  Instagram,
  Mail,
  MapPin,
  Phone,
  Youtube,
} from "lucide-react";
import { Logo } from "@/components/site/Logo";

const quickLinks = [
  { href: "/profil", label: "Profil Sekolah" },
  { href: "/program-keahlian", label: "Program Keahlian" },
  { href: "/akademik", label: "Akademik" },
  { href: "/berita", label: "Berita" },
  { href: "/prestasi", label: "Prestasi" },
  { href: "/galeri", label: "Galeri" },
  { href: "/ppdb", label: "PPDB Online" },
  { href: "/kontak", label: "Kontak" },
];

export function Footer({
  schoolName,
  address,
  phone,
  email,
  facebook,
  instagram,
  youtube,
}: {
  schoolName: string;
  address: string;
  phone: string;
  email: string;
  facebook?: string;
  instagram?: string;
  youtube?: string;
}) {
  const socials = [
    { href: facebook, label: "Facebook", icon: Facebook },
    { href: instagram, label: "Instagram", icon: Instagram },
    { href: youtube, label: "YouTube", icon: Youtube },
  ].filter((item) => Boolean(item.href));

  return (
    <footer className="bg-navy-950 text-white">
      <div className="container-page py-14">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo schoolName={schoolName} inverse />
            <p className="mt-5 max-w-xs text-sm leading-7 text-white/60">
              Pusat layanan digital sekolah: informasi, pembelajaran, dan administrasi dalam satu ekosistem.
            </p>
            <div className="mt-5 flex gap-2">
              {socials.length > 0 ? (
                socials.map(({ href, label, icon: Icon }) => (
                  <a
                    key={label}
                    href={href!}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={label}
                    className="grid h-9 w-9 place-items-center rounded-lg border border-white/15 bg-white/5 text-white/70 transition hover:bg-white/15 hover:text-white"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                ))
              ) : (
                <span className="text-xs text-white/40">Media sosial belum diisi.</span>
              )}
            </div>
          </div>

          <div>
            <h3 className="mb-5 text-sm font-bold">Navigasi Cepat</h3>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-3">
              {quickLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-white/60 transition hover:text-brand-sky">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-5 text-sm font-bold">Hubungi Kami</h3>
            <ul className="space-y-4 text-sm text-white/60">
              <li className="flex gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-sky" />
                <span>{address}</span>
              </li>
              <li className="flex gap-3">
                <Phone className="h-4 w-4 shrink-0 text-brand-sky" />
                <span>{phone}</span>
              </li>
              <li className="flex gap-3">
                <Mail className="h-4 w-4 shrink-0 text-brand-sky" />
                <span>{email}</span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <h3 className="text-sm font-bold">PPDB Online</h3>
            <p className="mt-2 text-sm leading-6 text-white/60">
              Daftar calon siswa baru melalui portal resmi sekolah.
            </p>
            <Link
              href="/ppdb"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-brand-sky hover:text-white"
            >
              Mulai pendaftaran <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-white/10 pt-6 text-xs text-white/40 sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} {schoolName}. Seluruh hak dilindungi.</span>
          <span>Website &amp; Sistem Manajemen Sekolah Terintegrasi</span>
        </div>
      </div>
    </footer>
  );
}
