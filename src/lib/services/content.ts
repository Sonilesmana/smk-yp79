import { queryAll, queryOne } from "@/lib/db";
import type {
  Achievement,
  DashboardStats,
  GalleryAlbum,
  GalleryImage,
  NewsItem,
  Program,
  SchoolSetting,
} from "@/types";

/** Konten publik tetap bisa dirender (dengan empty state) sebelum db:init dijalankan. */
async function safe<T>(load: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await load();
  } catch (error) {
    console.error("[content] Gagal membaca database:", error);
    return fallback;
  }
}

export async function getSettings(): Promise<Record<string, SchoolSetting>> {
  return safe(async () => {
    const rows = await queryAll<SchoolSetting>(
      "SELECT key, value, is_placeholder FROM school_settings",
    );
    return Object.fromEntries(rows.map((row) => [row.key, row]));
  }, {});
}

export async function getSetting(key: string, fallback = ""): Promise<string> {
  const setting = (await getSettings())[key];
  return setting?.value || fallback;
}

export async function getPrograms(): Promise<Program[]> {
  return safe(
    () =>
      queryAll<Program>(
        "SELECT * FROM programs WHERE is_active = 1 ORDER BY sort_order ASC, name ASC",
      ),
    [],
  );
}

export async function getAcademicYears(): Promise<{ id: string; name: string; is_active: number }[]> {
  return safe(
    () =>
      queryAll<{ id: string; name: string; is_active: number }>(
        "SELECT id, name, is_active FROM academic_years ORDER BY name DESC",
      ),
    [],
  );
}

export async function getDepartments(): Promise<{ id: string; code: string; name: string }[]> {
  return safe(
    () =>
      queryAll<{ id: string; code: string; name: string }>(
        "SELECT id, code, name FROM departments WHERE is_active = 1 ORDER BY sort_order ASC",
      ),
    [],
  );
}

export async function getProgramBySlug(slug: string): Promise<Program | null> {
  return safe(
    () =>
      queryOne<Program>(
        "SELECT * FROM programs WHERE slug = ? AND is_active = 1",
        [slug],
      ),
    null,
  );
}

export async function getPublishedNews(limit = 6): Promise<NewsItem[]> {
  return safe(
    () =>
      queryAll<NewsItem>(
        `SELECT n.*, c.name AS category_name
           FROM news n
           LEFT JOIN news_categories c ON c.id = n.category_id
          WHERE n.status = 'published'
          ORDER BY n.published_at DESC
          LIMIT ?`,
        [limit],
      ),
    [],
  );
}

export async function getNewsBySlug(slug: string): Promise<NewsItem | null> {
  return safe(
    () =>
      queryOne<NewsItem>(
        `SELECT n.*, c.name AS category_name
           FROM news n
           LEFT JOIN news_categories c ON c.id = n.category_id
          WHERE n.slug = ? AND n.status = 'published'`,
        [slug],
      ),
    null,
  );
}

export async function getAchievements(limit = 6): Promise<Achievement[]> {
  return safe(
    () =>
      queryAll<Achievement>(
        "SELECT * FROM achievements ORDER BY achieved_at DESC LIMIT ?",
        [limit],
      ),
    [],
  );
}

export async function getGalleries(): Promise<GalleryAlbum[]> {
  return safe(async () => {
    const albums = await queryAll<GalleryAlbum>(
      "SELECT id, slug, name, description, cover_url FROM galleries WHERE is_active = 1 ORDER BY created_at DESC",
    );
    const images = await queryAll<GalleryImage>(
      "SELECT * FROM gallery_images ORDER BY sort_order ASC",
    );
    return albums.map((album) => ({
      ...album,
      images: images.filter((image) => image.gallery_id === album.id),
    }));
  }, []);
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const empty: DashboardStats = {
    students: 0,
    teachers: 0,
    classes: 0,
    users: 0,
    programs: 0,
    achievements: 0,
    news: 0,
    ppdb: 0,
    presentToday: 0,
  };
  return safe(async () => {
    const today = new Date().toISOString().slice(0, 10);
    const results = await Promise.all([
      queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM students WHERE deleted_at IS NULL"),
      queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM teachers WHERE deleted_at IS NULL AND is_active = 1"),
      queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM classes WHERE is_active = 1"),
      queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM users WHERE deleted_at IS NULL AND status = 'active'"),
      queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM programs WHERE is_active = 1"),
      queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM achievements"),
      queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM news WHERE status = 'published'"),
      queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM ppdb_applications"),
      queryOne<{ total: number }>(
        `SELECT COUNT(*) AS total FROM attendance_records
          WHERE substr(scanned_at, 1, 10) = ? AND status IN ('present', 'late')`,
        [today],
      ),
    ]);
    const value = (row: { total: number } | null) => Number(row?.total ?? 0);
    return {
      students: value(results[0]),
      teachers: value(results[1]),
      classes: value(results[2]),
      users: value(results[3]),
      programs: value(results[4]),
      achievements: value(results[5]),
      news: value(results[6]),
      ppdb: value(results[7]),
      presentToday: value(results[8]),
    };
  }, empty);
}
