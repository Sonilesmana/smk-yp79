import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { getSetting } from "@/lib/services/content";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [schoolName, address, phone, email, facebook, instagram, youtube] = await Promise.all([
    getSetting("school_name", "SMK YP 79 Majalaya"),
    getSetting("address", "Alamat belum diisi."),
    getSetting("phone", "-"),
    getSetting("email", "-"),
    getSetting("social_facebook"),
    getSetting("social_instagram"),
    getSetting("social_youtube"),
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
