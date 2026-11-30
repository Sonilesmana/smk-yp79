import { PageTitle } from "@/components/dashboard/PageTitle";
import { EmptyState } from "@/components/ui/EmptyState";
import { requirePermission } from "@/lib/auth";
import { queryAll } from "@/lib/db";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AuditPage() {
  await requirePermission("audit.view");
  let logs: { id: string; action: string; module: string; detail: string | null; ip_address: string | null; created_at: string }[] = [];
  try {
    logs = await queryAll<typeof logs[number]>(
      "SELECT id, action, module, detail, ip_address, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 100",
    );
  } catch {
    // Empty state.
  }

  return (
    <>
      <PageTitle title="Audit Log" description="Catatan aktivitas penting untuk keperluan keamanan dan pelacakan." />
      {logs.length > 0 ? (
        <section className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-canvas text-xs font-bold uppercase tracking-wide text-muted">
                <tr>
                  {["Waktu", "Aksi", "Modul", "Detail", "IP"].map((head) => (
                    <th key={head} className="px-5 py-3">{head}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-5 py-3 text-xs text-muted">{formatDate(log.created_at)}</td>
                    <td className="px-5 py-3 font-semibold text-ink">{log.action.replace(/_/g, " ")}</td>
                    <td className="px-5 py-3 text-muted">{log.module}</td>
                    <td className="px-5 py-3 text-muted">{log.detail || "—"}</td>
                    <td className="px-5 py-3 text-xs text-muted">{log.ip_address || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <EmptyState title="Belum ada aktivitas" description="Log akan muncul setelah ada aktivitas login atau perubahan data." />
      )}
    </>
  );
}
