export interface AuthUser {
  id: string;
  username: string;
  email: string;
  full_name: string;
  role: string;
  /** Semua peran yang dimiliki pengguna (multi-role). */
  roles: string[];
  status: string;
  must_change_password: number;
  last_login_at: string | null;
}

export interface SessionPayload {
  sub: string;
  role: string;
  name: string;
  username: string;
}

export interface SchoolSetting {
  key: string;
  value: string;
  is_placeholder: number;
}

export interface Program {
  id: string;
  slug: string;
  name: string;
  description: string;
  image_url: string | null;
  competencies: string;
  curriculum: string;
  facilities: string;
  projects: string;
  careers: string;
  certification: string;
  is_placeholder: number;
}

export interface NewsCategory {
  id: string;
  name: string;
  slug: string;
}

export interface NewsItem {
  id: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  thumbnail_url: string | null;
  category_id: string | null;
  category_name?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  published_at: string | null;
  is_placeholder: number;
}

export interface Achievement {
  id: string;
  title: string;
  category: string;
  achieved_by: string;
  event_name: string | null;
  level: string | null;
  achieved_at: string | null;
  image_url: string | null;
  is_placeholder: number;
}

export interface GalleryAlbum {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  cover_url: string | null;
  images?: GalleryImage[];
}

export interface GalleryImage {
  id: string;
  gallery_id: string;
  image_url: string;
  caption: string | null;
  sort_order: number;
}

export interface DashboardStats {
  students: number;
  teachers: number;
  classes: number;
  users: number;
  programs: number;
  achievements: number;
  news: number;
  ppdb: number;
  presentToday: number;
}
