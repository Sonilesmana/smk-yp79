"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  History,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  XCircle,
} from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate } from "@/lib/utils";

type TaskRow = {
  id: string;
  reference_no: string;
  title: string;
  description: string;
  type: string;
  priority: string;
  deadline: string | null;
  status: string;
  sender_name: string | null;
  recipient_name: string | null;
  department_name: string | null;
  created_at: string;
};

type UserOption = { id: string; full_name: string; role: string };

type Detail = {
  task: TaskRow & { sender_id: string; recipient_id: string };
  history: { id: string; from_status: string | null; to_status: string; note: string | null; actor_name: string | null; created_at: string }[];
  messages: { id: string; body: string; sender_name: string | null; created_at: string }[];
  approvals: { id: string; status: string; note: string | null; approver_name: string | null; decided_at: string | null }[];
};

const statusLabels: Record<string, string> = {
  draft: "Draf",
  submitted: "Dikirim",
  reviewing: "Ditinjau",
  needs_revision: "Perlu revisi",
  approved: "Disetujui",
  rejected: "Ditolak",
  in_progress: "Dalam proses",
  completed: "Selesai",
  archived: "Arsip",
};

const typeLabels: Record<string, string> = {
  task: "Tugas",
  report: "Laporan",
  request: "Permintaan",
  approval: "Persetujuan",
  data_request: "Permintaan data",
};

const priorityLabels: Record<string, string> = {
  low: "Rendah",
  normal: "Normal",
  high: "Tinggi",
  urgent: "Mendesak",
};

const workflowStatuses = [
  "reviewing",
  "needs_revision",
  "approved",
  "rejected",
  "in_progress",
  "completed",
  "archived",
] as const;

const today = new Date().toISOString().slice(0, 10);

function statusClass(status: string): string {
  if (status === "approved" || status === "completed") return "bg-emerald-50 text-emerald-700";
  if (status === "rejected" || status === "needs_revision") return "bg-rose-50 text-rose-700";
  if (status === "urgent" || status === "high") return "bg-amber-50 text-amber-700";
  return "bg-navy-50 text-navy-900";
}

export function CoordinationCenter({
  currentUserId,
  canManage,
  canApprove,
}: {
  currentUserId: string;
  canManage: boolean;
  canApprove: boolean;
}) {
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [detail, setDetail] = useState<Detail | null>(null);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    type: "task",
    priority: "normal",
    recipient_id: "",
    deadline: "",
  });
  const [statusForm, setStatusForm] = useState({ status: "reviewing", note: "" });
  const [message, setMessage] = useState("");

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/coordination/tasks");
      const data = (await response.json()) as { tasks?: TaskRow[]; error?: string };
      if (!response.ok) throw new Error(data.error || "Gagal memuat tugas koordinasi.");
      setTasks(data.tasks ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat tugas koordinasi.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/coordination/tasks/${encodeURIComponent(id)}`);
      const data = (await response.json()) as Detail & { error?: string };
      if (!response.ok) throw new Error(data.error || "Gagal memuat detail tugas.");
      setDetail(data);
      setStatusForm({ status: data.task.status === "submitted" ? "reviewing" : data.task.status, note: "" });
      setMessage("");
    } catch (err) {
      setDetail(null);
      setError(err instanceof Error ? err.message : "Gagal memuat detail tugas.");
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    if (!creating && canManage) {
      void fetch("/api/coordination/users")
        .then((response) => response.json())
        .then((data: { users?: UserOption[] }) => setUsers(data.users ?? []))
        .catch(() => setUsers([]));
    }
  }, [creating, canManage]);

  useEffect(() => {
    if (selectedId) void loadDetail(selectedId);
  }, [selectedId, loadDetail]);

  const visibleTasks = useMemo(() => {
    if (!filter.trim()) return tasks;
    const needle = filter.trim().toLowerCase();
    return tasks.filter((task) =>
      [task.reference_no, task.title, task.status, task.sender_name, task.recipient_name]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle)),
    );
  }, [filter, tasks]);

  async function createTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.title.trim() || !form.description.trim() || !form.recipient_id) {
      setError("Judul, deskripsi, dan penerima wajib diisi.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/coordination/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title.trim(),
          description: form.description.trim(),
          type: form.type,
          priority: form.priority,
          recipient_id: form.recipient_id,
          deadline: form.deadline || null,
        }),
      });
      const data = (await response.json()) as { referenceNo?: string; error?: string };
      if (!response.ok) throw new Error(data.error || "Gagal membuat tugas.");
      setNotice(`Tugas ${data.referenceNo ?? ""} berhasil dibuat dan penerima mendapat notifikasi.`);
      setForm({ title: "", description: "", type: "task", priority: "normal", recipient_id: "", deadline: "" });
      setCreating(false);
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat tugas.");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus() {
    if (!selectedId) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/coordination/tasks/${encodeURIComponent(selectedId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(statusForm),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Gagal memperbarui status.");
      setNotice("Status tugas diperbarui. Pihak terkait mendapat notifikasi.");
      await Promise.all([loadTasks(), loadDetail(selectedId)]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui status.");
    } finally {
      setSaving(false);
    }
  }

  async function sendMessage() {
    if (!detail || !message.trim()) return;
    const recipientId =
      detail.task.sender_id === currentUserId ? detail.task.recipient_id : detail.task.sender_id;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/coordination/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task_id: detail.task.id, recipient_id: recipientId, body: message.trim() }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Gagal mengirim pesan.");
      setMessage("");
      setNotice("Pesan terkirim dan penerima mendapat notifikasi.");
      await loadDetail(selectedId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim pesan.");
    } finally {
      setSaving(false);
    }
  }

  const detailRecipientName =
    detail && (detail.task.sender_id === currentUserId ? detail.task.recipient_name : detail.task.sender_name);

  return (
    <div className="space-y-4">
      <section className="surface-card flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 className="text-sm font-extrabold text-ink">Pusat Koordinasi Sekolah</h2>
          <p className="mt-1 text-xs text-muted">
            {tasks.length} tugas · {tasks.filter((task) => task.status === "submitted" || task.status === "reviewing").length} menunggu tindak lanjut
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            className="input py-2 text-xs"
            placeholder="Cari nomor, judul, atau status"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            aria-label="Cari tugas koordinasi"
          />
          {canManage && (
            <button
              type="button"
              className={creating ? "btn-outline py-2 text-xs" : "btn-blue py-2 text-xs"}
              onClick={() => {
                setCreating((value) => !value);
                setError("");
                setNotice("");
              }}
            >
              {creating ? <XCircle className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {creating ? "Batal" : "Tugas baru"}
            </button>
          )}
          <button type="button" className="btn-outline py-2 text-xs" onClick={() => void loadTasks()}>
            <RefreshCw className="h-3.5 w-3.5" /> Segarkan
          </button>
        </div>
      </section>

      {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
      {notice && <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</p>}

      {creating && (
        <section className="surface-card p-5">
          <h3 className="mb-4 text-sm font-bold text-ink">Buat tugas / permintaan koordinasi</h3>
          <form onSubmit={createTask} className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="label" htmlFor="co-title">Judul</label>
              <input
                id="co-title"
                className="input"
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                placeholder="Contoh: Rekap kehadiran kelas XII TJKT"
              />
            </div>
            <div className="md:col-span-2">
              <label className="label" htmlFor="co-description">Deskripsi</label>
              <textarea
                id="co-description"
                className="input min-h-24"
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                placeholder="Jelaskan kebutuhan, batas waktu, dan hasil yang diharapkan"
              />
            </div>
            <div>
              <label className="label" htmlFor="co-recipient">Penerima</label>
              <select
                id="co-recipient"
                className="input"
                value={form.recipient_id}
                onChange={(event) => setForm({ ...form, recipient_id: event.target.value })}
              >
                <option value="">Pilih penerima</option>
                {users.map((user) => (
                  <option key={user.id} value={user.id}>{user.full_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="co-type">Jenis</label>
              <select
                id="co-type"
                className="input"
                value={form.type}
                onChange={(event) => setForm({ ...form, type: event.target.value })}
              >
                {Object.entries(typeLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="co-priority">Prioritas</label>
              <select
                id="co-priority"
                className="input"
                value={form.priority}
                onChange={(event) => setForm({ ...form, priority: event.target.value })}
              >
                {Object.entries(priorityLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="co-deadline">Batas waktu</label>
              <input
                id="co-deadline"
                type="date"
                min={today}
                className="input"
                value={form.deadline}
                onChange={(event) => setForm({ ...form, deadline: event.target.value })}
              />
            </div>
            <div className="md:col-span-2">
              <button type="submit" disabled={saving} className="btn-primary py-2.5 text-xs disabled:opacity-50">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Kirim tugas
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <section className="surface-card overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center gap-2 p-10 text-sm text-muted">
              <Loader2 className="h-4 w-4 animate-spin" /> Memuat tugas…
            </div>
          ) : visibleTasks.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="Belum ada tugas koordinasi"
              description="Tugas dan permintaan antarbagian akan muncul di sini setelah dibuat."
            />
          ) : (
            <div className="divide-y divide-line">
              {visibleTasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => setSelectedId(task.id)}
                  className={`block w-full p-4 text-left transition hover:bg-navy-50/60 ${selectedId === task.id ? "bg-navy-50" : ""}`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-brand-blue">{task.reference_no}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusClass(task.status)}`}>
                      {statusLabels[task.status] ?? task.status}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusClass(task.priority)}`}>
                      {priorityLabels[task.priority] ?? task.priority}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-bold text-ink">{task.title}</p>
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted">{task.description}</p>
                  <p className="mt-2 text-[11px] text-muted">
                    {task.sender_name ?? "—"} → {task.recipient_name ?? "—"}
                    {task.deadline ? ` · ${formatDate(task.deadline)}` : ""}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="surface-card p-5">
          {!selectedId ? (
            <EmptyState
              icon={ClipboardList}
              title="Pilih tugas"
              description="Pilih tugas di daftar untuk melihat riwayat, pesan, dan tindakan persetujuan."
            />
          ) : detailLoading || !detail ? (
            <div className="flex items-center justify-center gap-2 p-10 text-sm text-muted">
              <Loader2 className="h-4 w-4 animate-spin" /> Memuat detail…
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-bold text-brand-blue">{detail.task.reference_no}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusClass(detail.task.status)}`}>
                    {statusLabels[detail.task.status] ?? detail.task.status}
                  </span>
                </div>
                <h3 className="mt-2 text-base font-extrabold text-ink">{detail.task.title}</h3>
                <p className="mt-1 text-xs text-muted">
                  {typeLabels[detail.task.type] ?? detail.task.type} · {detail.task.sender_name ?? "—"} → {detail.task.recipient_name ?? "—"} · {formatDate(detail.task.created_at)}
                </p>
                <p className="mt-3 whitespace-pre-line text-sm leading-6 text-muted">{detail.task.description}</p>
              </div>

              <div className="rounded-xl border border-line bg-canvas p-4">
                <h4 className="flex items-center gap-2 text-xs font-bold text-ink">
                  <History className="h-3.5 w-3.5" /> Perbarui status
                </h4>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <select
                    className="input py-2 text-xs"
                    value={statusForm.status}
                    onChange={(event) => setStatusForm({ ...statusForm, status: event.target.value })}
                    disabled={saving}
                  >
                    {workflowStatuses
                      .filter((status) => canApprove || (status !== "approved" && status !== "rejected"))
                      .map((status) => (
                        <option key={status} value={status}>{statusLabels[status]}</option>
                      ))}
                  </select>
                  <input
                    className="input py-2 text-xs"
                    placeholder="Catatan (opsional)"
                    value={statusForm.note}
                    onChange={(event) => setStatusForm({ ...statusForm, note: event.target.value })}
                    disabled={saving}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void updateStatus()}
                  disabled={saving || statusForm.status === detail.task.status}
                  className="btn-blue mt-3 py-2 text-xs disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Simpan status
                </button>
                {!canApprove && (
                  <p className="mt-2 text-[11px] text-muted">Persetujuan akhir hanya untuk pejabat berwenang.</p>
                )}
              </div>

              <div>
                <h4 className="flex items-center gap-2 text-xs font-bold text-ink">
                  <MessageSquare className="h-3.5 w-3.5" /> Pesan koordinasi
                </h4>
                <div className="mt-3 space-y-2">
                  {detail.messages.length === 0 ? (
                    <p className="text-xs text-muted">Belum ada pesan pada tugas ini.</p>
                  ) : (
                    detail.messages.map((item) => (
                      <div key={item.id} className="rounded-xl border border-line bg-white p-3">
                        <p className="text-[11px] font-bold text-navy-900">
                          {item.sender_name ?? "Pengguna"} · {formatDate(item.created_at)}
                        </p>
                        <p className="mt-1 whitespace-pre-line text-xs leading-5 text-muted">{item.body}</p>
                      </div>
                    ))
                  )}
                </div>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input
                    className="input py-2 text-xs"
                    placeholder={`Tulis pesan untuk ${detailRecipientName ?? "pihak terkait"}`}
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    disabled={saving}
                  />
                  <button
                    type="button"
                    onClick={() => void sendMessage()}
                    disabled={saving || !message.trim()}
                    className="btn-outline py-2 text-xs disabled:opacity-50"
                  >
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    Kirim
                  </button>
                </div>
              </div>

              <div>
                <h4 className="flex items-center gap-2 text-xs font-bold text-ink">
                  <History className="h-3.5 w-3.5" /> Riwayat status
                </h4>
                <ol className="mt-3 space-y-2">
                  {detail.history.map((item) => (
                    <li key={item.id} className="flex gap-3 text-xs">
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-blue" />
                      <div>
                        <p className="font-bold text-ink">
                          {item.from_status ? `${statusLabels[item.from_status] ?? item.from_status} → ` : ""}
                          {statusLabels[item.to_status] ?? item.to_status}
                        </p>
                        <p className="text-muted">
                          {item.actor_name ?? "Sistem"} · {formatDate(item.created_at)}
                          {item.note ? ` · ${item.note}` : ""}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              {detail.approvals.length > 0 && (
                <div className="rounded-xl border border-line bg-canvas p-4">
                  <h4 className="flex items-center gap-2 text-xs font-bold text-ink">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Persetujuan
                  </h4>
                  <ul className="mt-2 space-y-1 text-xs text-muted">
                    {detail.approvals.map((item) => (
                      <li key={item.id}>
                        {item.status === "approved" ? <XCircle className="mr-1 hidden h-3 w-3" /> : null}
                        {item.approver_name ?? "Pejabat"} · {statusLabels[item.status] ?? item.status}
                        {item.decided_at ? ` · ${formatDate(item.decided_at)}` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
