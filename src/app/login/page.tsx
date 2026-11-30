import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { GraduationCap, ShieldCheck, Sparkles } from "lucide-react";
import { LoginForm } from "@/components/auth/LoginForm";
import { Logo } from "@/components/site/Logo";
import { getCurrentUser } from "@/lib/auth";
import { dashboardPath } from "@/lib/rbac";
import { getPublicSetting } from "@/lib/services/public-content";

export const metadata: Metadata = { title: "Login" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(dashboardPath(user.role));
  const schoolName = await getPublicSetting("school_name", "SMK YP 79 Majalaya");

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-navy-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-32 top-10 h-96 w-96 rounded-full bg-brand-sky/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-brand-blue/30 blur-3xl" />
        <div className="relative">
          <Logo schoolName={schoolName} inverse />
        </div>
        <div className="relative max-w-lg">
          <h2 className="text-4xl font-extrabold leading-tight">
            Satu portal untuk seluruh layanan sekolah.
          </h2>
          <p className="mt-4 text-sm leading-8 text-white/70">
            Administrasi, akademik, absensi, pembelajaran, dan komunikasi terhubung dalam satu sistem yang aman.
          </p>
          <div className="mt-10 space-y-4">
            {[
              { icon: ShieldCheck, text: "Akses berdasarkan peran dan hak yang berlaku di server" },
              { icon: GraduationCap, text: "Data siswa, guru, dan orang tua dalam satu database" },
              { icon: Sparkles, text: "Antarmuka modern yang nyaman di desktop maupun ponsel" },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 text-sm text-white/80">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/10">
                  <Icon className="h-4 w-4 text-brand-sky" />
                </span>
                {text}
              </div>
            ))}
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/5">
          <Image
            src="/illustrations/hero-school.svg"
            alt="Ilustrasi sekolah digital"
            width={1200}
            height={900}
            unoptimized
            className="h-48 w-full object-cover opacity-90"
          />
        </div>
      </section>

      <section className="flex items-center justify-center bg-white px-6 py-16 sm:px-12">
        <LoginForm />
      </section>
    </div>
  );
}
