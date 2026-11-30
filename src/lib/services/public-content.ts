import { unstable_cache } from "next/cache";
import { queryOne } from "@/lib/db";
import type { DashboardStats } from "@/types";
import {
  getAchievements,
  getAcademicYears,
  getDepartments,
  getGalleries,
  getNewsBySlug,
  getProgramBySlug,
  getPrograms,
  getPublishedNews,
  getSettings,
} from "@/lib/services/content";

/** Satu tag untuk semua konten publik; admin memakainya saat revalidasi. */
export const PUBLIC_CONTENT_TAG = "public-content";

const cacheOptions = {
  tags: [PUBLIC_CONTENT_TAG],
  revalidate: 300,
};

async function safe<T>(load: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await load();
  } catch (error) {
    console.error("[public-content] Gagal membaca database:", error);
    return fallback;
  }
}

export const getPublicSettings = unstable_cache(
  () => getSettings(),
  ["public-settings-v1"],
  cacheOptions,
);

export async function getPublicSetting(key: string, fallback = ""): Promise<string> {
  const settings = await getPublicSettings();
  return settings[key]?.value || fallback;
}

export const getPublicPrograms = unstable_cache(
  () => getPrograms(),
  ["public-programs-v1"],
  cacheOptions,
);

export const getPublicProgramBySlug = unstable_cache(
  (slug: string) => getProgramBySlug(slug),
  ["public-program-slug-v1"],
  cacheOptions,
);

export const getPublicNews = unstable_cache(
  (limit: number) => getPublishedNews(limit),
  ["public-news-v1"],
  cacheOptions,
);

export const getPublicNewsBySlug = unstable_cache(
  (slug: string) => getNewsBySlug(slug),
  ["public-news-slug-v1"],
  cacheOptions,
);

export const getPublicAchievements = unstable_cache(
  (limit: number) => getAchievements(limit),
  ["public-achievements-v1"],
  cacheOptions,
);

export const getPublicGalleries = unstable_cache(
  () => getGalleries(),
  ["public-galleries-v1"],
  cacheOptions,
);

export const getPublicAcademicYears = unstable_cache(
  () => getAcademicYears(),
  ["public-academic-years-v1"],
  cacheOptions,
);

export const getPublicDepartments = unstable_cache(
  () => getDepartments(),
  ["public-departments-v1"],
  cacheOptions,
);

export const getPublicAcademicCounts = unstable_cache(
  () =>
    safe(async () => {
      const [subjects, schedules] = await Promise.all([
        queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM subjects WHERE is_active = 1"),
        queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM schedules"),
      ]);
      return {
        subjects: Number(subjects?.total ?? 0),
        schedules: Number(schedules?.total ?? 0),
      };
    }, { subjects: 0, schedules: 0 }),
  ["public-academic-counts-v1"],
  cacheOptions,
);

const emptyStats: DashboardStats = {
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

/**
 * Versi publik untuk statistik beranda. Satu kueri agregat dipakai agar tidak
 * melakukan sembilan round-trip ke Turso pada setiap render halaman.
 */
export const getPublicStats = unstable_cache(
  () =>
    safe(async () => {
      const today = new Date().toISOString().slice(0, 10);
      const row = await queryOne<Record<string, number>>(
        `SELECT
           (SELECT COUNT(*) FROM students WHERE deleted_at IS NULL) AS students,
           (SELECT COUNT(*) FROM teachers WHERE deleted_at IS NULL AND is_active = 1) AS teachers,
           (SELECT COUNT(*) FROM classes WHERE is_active = 1) AS classes,
           (SELECT COUNT(*) FROM users WHERE deleted_at IS NULL AND status = 'active') AS users,
           (SELECT COUNT(*) FROM programs WHERE is_active = 1) AS programs,
           (SELECT COUNT(*) FROM achievements) AS achievements,
           (SELECT COUNT(*) FROM news WHERE status = 'published') AS news,
           (SELECT COUNT(*) FROM ppdb_applications) AS ppdb,
           (SELECT COUNT(*) FROM attendance_records
             WHERE substr(scanned_at, 1, 10) = ?
               AND status IN ('present', 'late')) AS presentToday`,
        [today],
      );
      const value = (key: keyof DashboardStats) => Number(row?.[key] ?? 0);
      return {
        students: value("students"),
        teachers: value("teachers"),
        classes: value("classes"),
        users: value("users"),
        programs: value("programs"),
        achievements: value("achievements"),
        news: value("news"),
        ppdb: value("ppdb"),
        presentToday: value("presentToday"),
      };
    }, emptyStats),
  ["public-stats-v2"],
  cacheOptions,
);
