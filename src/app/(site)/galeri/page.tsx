import type { Metadata } from "next";
import { Image as ImageIcon } from "lucide-react";
import { GalleryGrid } from "@/components/site/GalleryGrid";
import { PageHero } from "@/components/site/PageHero";
import { EmptyState } from "@/components/ui/EmptyState";
import { getGalleries } from "@/lib/services/content";

export const metadata: Metadata = { title: "Galeri" };
export const dynamic = "force-dynamic";

export default async function GaleriPage() {
  const galleries = await getGalleries();
  const images = galleries.flatMap((album) => album.images ?? []);
  return (
    <>
      <PageHero
        eyebrow="Galeri"
        title="Dokumentasi kegiatan sekolah"
        description="Klik foto untuk melihat tampilan penuh. Gunakan tombol panjang pada keyboard untuk berpindah."
      />
      <div className="container-page section space-y-12">
        {images.length > 0 ? (
          <GalleryGrid images={images} />
        ) : (
          <EmptyState
            icon={ImageIcon}
            title="Belum ada foto"
            description="Album dan foto akan tampil setelah diunggah melalui dashboard admin."
          />
        )}
        {galleries.map((album) => (
          <section key={album.id}>
            <h2 className="text-xl font-extrabold text-ink">{album.name}</h2>
            {album.description && <p className="mt-2 text-sm text-muted">{album.description}</p>}
          </section>
        ))}
      </div>
    </>
  );
}
