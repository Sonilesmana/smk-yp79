import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { getPublicSetting } from "@/lib/services/public-content";

/** Halaman publik dirender sekali lalu di-refresh dari CDN; mutasi admin
 *  membatalkan cache melalui revalidatePublicContent(). */
export const revalidate = 300;

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [schoolName, address, phone, email, facebook, instagram, youtube] = await Promise.all([
    getPublicSetting("school_name", "SMK YP 79 Majalaya"),
    getPublicSetting("address", "Alamat belum diisi."),
    getPublicSetting("phone", "-"),
    getPublicSetting("email", "-"),
    getPublicSetting("social_facebook"),
    getPublicSetting("social_instagram"),
    getPublicSetting("social_youtube"),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <Header schoolName={schoolName} />
      <main className="flex-1">{children}</main>
      <Footer
        schoolName={schoolName}
        address={address}
        phone={phone}
        email={email}
        facebook={facebook}
        instagram={instagram}
        youtube={youtube}
      />
    </div>
  );
}
