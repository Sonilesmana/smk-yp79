import type { Metadata } from "next";
import { Trophy } from "lucide-react";
import { AchievementCard } from "@/components/site/Cards";
import { PageHero } from "@/components/site/PageHero";
import { EmptyState } from "@/components/ui/EmptyState";
import { getAchievements } from "@/lib/services/content";

export const metadata: Metadata = { title: "Prestasi" };
export const dynamic = "force-dynamic";

export default async function PrestasiPage() {
  const achievements = await getAchievements(50);
  return (
    <>
      <PageHero
        eyebrow="Prestasi"
        title="Prestasi siswa, guru, dan sekolah"
        description="Dokumentasi capaian dan penghargaan yang diperoleh civitas sekolah."
      />
      <div className="container-page section">
        {achievements.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {achievements.map((item) => (
              <AchievementCard key={item.id} achievement={item} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Trophy}
            title="Belum ada prestasi"
            description="Prestasi akan tampil setelah dicatat melalui dashboard admin."
          />
        )}
      </div>
    </>
  );
}
