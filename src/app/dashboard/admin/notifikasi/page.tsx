import { PageTitle } from "@/components/dashboard/PageTitle";
import { SendNotificationForm } from "@/components/dashboard/SendNotificationForm";
import { EmptyState } from "@/components/ui/EmptyState";
import { requirePermission } from "@/lib/auth";
import { queryAll } from "@/lib/db";
import { ROLES, ROLE_LABELS } from "@/lib/rbac";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminNotificationsPage() {
  await requirePermission("users.manage");

  const users = await queryAll<{
    id: string;
    full_name: string;
    username: string;
    role: string;
  }>(
    `SELECT id, full_name, username, role
       FROM users
      WHERE status = 'active' AND deleted_at IS NULL
      ORDER BY full_name
      LIMIT 500`,
  );

  const recent = await queryAll<{
    id: string;
    title: string;
    body: string;
    category: string;
    created_at: string;
    recipient_name: string;
    recipient_role: string;
  }>(
    `SELECT n.id, n.title, n.body, n.category, n.created_at,
            u.full_name AS recipient_name, u.role AS recipient_role
       FROM notifications n
       JOIN users u ON u.id = n.user_id
      ORDER BY n.created_at DESC
      LIMIT 20`,
  );

  return (
    <>
      <PageTitle
        title="Kirim Notifikasi"
        description="Notifikasi masuk ke dashboard penerima. Skema database belum menyimpan pengirim, sehingga daftar di bawah menampilkan notifikasi terbaru yang tercatat."
      />
      <SendNotificationForm
        roles={ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role] }))}
        users={users}
      />

      <section className="mt-6">
        <h2 className="mb-3 text-sm font-bold text-ink">Notifikasi Terbaru</h2>
        {recent.length > 0 ? (
          <div className="surface-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-canvas text-xs font-bold uppercase tracking-wide text-muted">
                  <tr>
                    {["Waktu", "Judul", "Kategori", "Penerima", "Isi"].map((head) => (
                      <th key={head} className="px-5 py-3">{head}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {recent.map((item) => (
                    <tr key={item.id}>
                      <td className="px-5 py-3 text-xs text-muted">{formatDate(item.created_at)}</td>
                      <td className="px-5 py-3 font-semibold text-ink">{item.title}</td>
                      <td className="px-5 py-3 text-muted">{item.category}</td>
                      <td className="px-5 py-3 text-muted">
                        {item.recipient_name}
                        <span className="block text-[11px]">{ROLE_LABELS[item.recipient_role as keyof typeof ROLE_LABELS] || item.recipient_role}</span>
                      </td>
                      <td className="px-5 py-3 text-xs text-muted">{item.body.slice(0, 140)}{item.body.length > 140 ? "..." : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <EmptyState title="Belum ada notifikasi" description="Notifikasi yang dikirim akan tampil di sini." />
        )}
      </section>
    </>
  );
}
