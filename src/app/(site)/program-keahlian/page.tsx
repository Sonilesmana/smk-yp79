import type { Metadata } from "next";
import { ProgramCard } from "@/components/site/Cards";
import { PageHero } from "@/components/site/PageHero";
import { EmptyState } from "@/components/ui/EmptyState";
import { getPrograms } from "@/lib/services/content";

export const metadata: Metadata = { title: "Program Keahlian" };
export const dynamic = "force-dynamic";

export default async function ProgramsPage() {
  const programs = await getPrograms();
  return (
    <>
      <PageHero
        eyebrow="Program Keahlian"
        title="Pilih jalur keahlianmu"
        description="Setiap program dirancang untuk membekali siswa dengan kompetensi praktis dan relevan dengan dunia kerja."
      />
      <div className="container-page section">
        {programs.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {programs.map((program) => (
              <ProgramCard key={program.id} program={program} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="Belum ada program keahlian"
            description="Program keahlian akan tampil setelah dipublikasikan melalui dashboard admin."
          />
        )}
      </div>
    </>
  );
}
