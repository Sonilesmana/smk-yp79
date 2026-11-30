import { PageTitle } from "@/components/dashboard/PageTitle";
import { NotificationList, type NotificationItem } from "@/components/dashboard/NotificationList";
import { requireUser } from "@/lib/auth";
import { queryAll } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const user = await requireUser();
  const notifications = await queryAll<NotificationItem>(
    `SELECT id, title, body, category, link, is_read, created_at
       FROM notifications
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT 50`,
    [user.id],
  );

  return (
    <>
      <PageTitle
        title="Notifikasi"
        description="Pemberitahuan dari sekolah untuk akun Anda. Maksimal 50 notifikasi terbaru ditampilkan."
      />
      <NotificationList items={notifications} />
    </>
  );
}
