import { revalidatePath, revalidateTag } from "next/cache";
import { PUBLIC_CONTENT_TAG } from "@/lib/services/public-content";

const PUBLIC_PATHS = [
  "/",
  "/profil",
  "/program-keahlian",
  "/program-keahlian/[slug]",
  "/akademik",
  "/berita",
  "/berita/[slug]",
  "/prestasi",
  "/galeri",
  "/ppdb",
  "/kontak",
] as const;

/**
 * Dipanggil setelah mutasi admin/PPDB agar HTML statis dan data publik
 * tidak menampilkan konten lama setelah perubahan tersimpan.
 */
export function revalidatePublicContent(): void {
  revalidateTag(PUBLIC_CONTENT_TAG, { expire: 0 });

  for (const path of PUBLIC_PATHS) {
    if (path.includes("[")) {
      revalidatePath(path, "page");
    } else {
      revalidatePath(path);
    }
  }
}
