import type { Metadata } from "next";
import { Mail, MapPin, Phone } from "lucide-react";
import { ContactForm } from "@/components/site/ContactForm";
import { PageHero } from "@/components/site/PageHero";
import { getSettings } from "@/lib/services/content";

export const metadata: Metadata = { title: "Kontak" };
export const dynamic = "force-dynamic";

export default async function KontakPage() {
  const settings = await getSettings();
  const value = (key: string) => settings[key]?.value || "Belum diisi.";
  const contacts = [
    { icon: MapPin, label: "Alamat", value: value("address") },
    { icon: Phone, label: "Telepon", value: value("phone") },
    { icon: Mail, label: "Email", value: value("email") },
  ];

  return (
    <>
      <PageHero
        eyebrow="Kontak"
        title="Hubungi sekolah"
        description="Untuk pertanyaan, informasi PPDB, atau keperluan lainnya."
      />
      <div className="container-page section grid gap-8 lg:grid-cols-[360px_1fr] lg:items-start">
        <div className="space-y-4">
          {contacts.map(({ icon: Icon, label, value: content }) => (
            <div key={label} className="surface-card p-5">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy-50 text-navy-900">
                <Icon className="h-5 w-5" />
              </span>
              <p className="mt-3 text-xs font-bold uppercase tracking-wide text-muted">{label}</p>
              <p className="mt-1 text-sm leading-7 text-ink">{content}</p>
            </div>
          ))}
          <div className="rounded-2xl bg-navy-900 p-5 text-white">
            <p className="text-sm font-bold">Jam Layanan</p>
            <p className="mt-2 text-sm leading-7 text-white/70">
              Jam operasional belum diisi — ubah melalui Dashboard → Pengaturan Website.
            </p>
          </div>
        </div>
        <ContactForm />
      </div>
    </>
  );
}
