import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-plus-jakarta",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "SMK YP 79 Majalaya — Website Resmi",
    template: "%s | SMK YP 79 Majalaya",
  },
  description:
    "Website resmi SMK YP 79 Majalaya: profil sekolah, program keahlian, berita, prestasi, galeri, dan PPDB online.",
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "SMK YP 79 Majalaya",
    title: "SMK YP 79 Majalaya",
    description: "Pusat layanan digital sekolah yang modern, profesional, dan terintegrasi.",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={plusJakarta.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
