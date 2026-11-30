"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";

type Department = { id: string; code: string; name: string };

const initial = {
  full_name: "",
  nik: "",
  nisn: "",
  gender: "",
  birth_place: "",
  birth_date: "",
  address: "",
  previous_school: "",
  phone: "",
  email: "",
  parent_name: "",
  parent_phone: "",
  department_id: "",
};

export function PPDBForm({ departments }: { departments: Department[] }) {
  const [form, setForm] = useState(initial);
  const [state, setState] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const [registrationNo, setRegistrationNo] = useState("");

  const set = (key: keyof typeof initial, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("loading");
    setMessage("");
    try {
      const response = await fetch("/api/ppdb", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await response.json()) as {
        registrationNo?: string;
        error?: string;
      };
      if (!response.ok || !data.registrationNo) {
        throw new Error(data.error || "Pendaftaran gagal. Silakan coba lagi.");
      }
      setRegistrationNo(data.registrationNo);
      setForm(initial);
      setState("success");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Terjadi kesalahan.");
      setState("error");
    }
  }

  if (state === "success") {
    return (
      <div className="rounded-2xl border border-success/20 bg-success/5 p-8 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
        <h3 className="mt-4 text-lg font-bold text-ink">Pendaftaran berhasil dikirim</h3>
        <p className="mt-2 text-sm leading-7 text-muted">
          Simpan nomor pendaftaran berikut untuk proses verifikasi:
        </p>
        <p className="mt-3 text-xl font-extrabold tracking-wide text-navy-900">{registrationNo}</p>
        <button
          type="button"
          onClick={() => setState("idle")}
          className="btn-outline mt-6"
        >
          Isi formulir lain
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="surface-card p-6 sm:p-8">
      <h2 className="text-lg font-bold text-ink">Formulir Pendaftaran</h2>
      <p className="mt-1 text-sm text-muted">
        Lengkapi data dengan benar. Status pendaftaran akan diverifikasi oleh sekolah.
      </p>

      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="full_name">Nama Lengkap *</label>
          <input id="full_name" name="full_name" required className="input" value={form.full_name} onChange={(e) => set("full_name", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="nik">NIK</label>
          <input id="nik" name="nik" inputMode="numeric" className="input" value={form.nik} onChange={(e) => set("nik", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="nisn">NISN</label>
          <input id="nisn" name="nisn" inputMode="numeric" className="input" value={form.nisn} onChange={(e) => set("nisn", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="gender">Jenis Kelamin *</label>
          <select id="gender" name="gender" required className="input" value={form.gender} onChange={(e) => set("gender", e.target.value)}>
            <option value="">Pilih</option>
            <option value="L">Laki-laki</option>
            <option value="P">Perempuan</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="birth_date">Tanggal Lahir *</label>
          <input id="birth_date" name="birth_date" type="date" required className="input" value={form.birth_date} onChange={(e) => set("birth_date", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="birth_place">Tempat Lahir *</label>
          <input id="birth_place" name="birth_place" required className="input" value={form.birth_place} onChange={(e) => set("birth_place", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="phone">Nomor Telepon *</label>
          <input id="phone" name="phone" type="tel" required className="input" placeholder="08xxxxxxxxxx" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="address">Alamat *</label>
          <textarea id="address" name="address" required rows={3} className="input" value={form.address} onChange={(e) => set("address", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="previous_school">Asal Sekolah *</label>
          <input id="previous_school" name="previous_school" required className="input" value={form.previous_school} onChange={(e) => set("previous_school", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" className="input" value={form.email} onChange={(e) => set("email", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="department_id">Pilihan Program Keahlian *</label>
          <select id="department_id" name="department_id" required className="input" value={form.department_id} onChange={(e) => set("department_id", e.target.value)}>
            <option value="">Pilih program</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="parent_name">Nama Orang Tua / Wali *</label>
          <input id="parent_name" name="parent_name" required className="input" value={form.parent_name} onChange={(e) => set("parent_name", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="parent_phone">Telepon Orang Tua *</label>
          <input id="parent_phone" name="parent_phone" type="tel" required className="input" value={form.parent_phone} onChange={(e) => set("parent_phone", e.target.value)} />
        </div>
      </div>

      {state === "error" && (
        <p className="mt-5 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
          {message}
        </p>
      )}

      <div className="mt-7 flex flex-wrap items-center gap-4">
        <button type="submit" disabled={state === "loading"} className="btn-blue disabled:opacity-60">
          {state === "loading" ? (
            <><Loader2 className="h-4 w-4 animate-spin" /> Mengirim...</>
          ) : (
            <><Send className="h-4 w-4" /> Kirim Pendaftaran</>
          )}
        </button>
        <p className="text-xs text-muted">
          Data Anda hanya digunakan untuk proses PPDB dan disimpan di database sekolah.
        </p>
      </div>
    </form>
  );
}
