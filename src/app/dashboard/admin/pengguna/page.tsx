import { PageTitle } from "@/components/dashboard/PageTitle";
import { CreateUserForm } from "@/components/dashboard/CreateUserForm";
import { requirePermission } from "@/lib/auth";
import { queryAll } from "@/lib/db";
import { hasAnyPermission, ROLES, ROLE_LABELS } from "@/lib/rbac";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const user = await requirePermission("users.view");
  let users: {
    id: string;
    username: string;
    email: string;
    full_name: string;
    role: string;
    status: string;
    must_change_password: number;
    last_login_at: string | null;
    created_at: string;
  }[] = [];
  try {
    users = await queryAll<typeof users[number]>(
      `SELECT id, username, email, full_name, role, status, must_change_password, last_login_at, created_at
         FROM users WHERE deleted_at IS NULL ORDER BY created_at DESC`,
    );
  } catch {
    // Empty state.
  }

  return (
    <>
      <PageTitle
        title="Manajemen Pengguna"
        description="Kelola akun dan peran. Hak akses diperiksa kembali di server pada setiap permintaan."
      />
      {hasAnyPermission(user.roles, "users.manage") && (
        <div className="mb-6">
          <CreateUserForm roles={ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role] }))} />
        </div>
      )}

      <section className="surface-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-canvas text-xs font-bold uppercase tracking-wide text-muted">
              <tr>
                {["Nama", "Username", "Email", "Peran", "Status", "Login Terakhir"].map((head) => (
                  <th key={head} className="px-5 py-3">{head}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {users.length > 0 ? users.map((item) => (
                <tr key={item.id} className="hover:bg-canvas/60">
                  <td className="px-5 py-3 font-semibold text-ink">{item.full_name}</td>
                  <td className="px-5 py-3 text-muted">{item.username}</td>
                  <td className="px-5 py-3 text-muted">{item.email}</td>
                  <td className="px-5 py-3">
                    <span className="rounded-lg bg-navy-50 px-2 py-1 text-[11px] font-bold text-navy-900">
                      {ROLE_LABELS[item.role as keyof typeof ROLE_LABELS] || item.role}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <span className={`text-[11px] font-bold ${item.status === "active" ? "text-success" : "text-danger"}`}>
                      {item.status === "active" ? "Aktif" : "Nonaktif"}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-xs text-muted">{formatDate(item.last_login_at)}</td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-muted">
                    Belum ada akun pengguna.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
