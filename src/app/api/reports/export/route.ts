import PDFDocument from "pdfkit";
import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { apiGuard, clientIp, logAudit } from "@/lib/auth";
import { queryAll } from "@/lib/db";

export const runtime = "nodejs";

const typeSchema = z.enum(["students", "teachers", "attendance", "grades", "ppdb"]);
const formatSchema = z.enum(["excel", "pdf"]);

type ReportColumn = {
  key: string;
  label: string;
  width: number;
  pdfWeight?: number;
};

type ReportDefinition = {
  title: string;
  sql: string;
  columns: ReportColumn[];
  landscape: boolean;
};

const REPORTS: Record<z.infer<typeof typeSchema>, ReportDefinition> = {
  students: {
    title: "Data Siswa",
    landscape: true,
    sql: `SELECT s.nis, s.nisn, s.full_name, s.gender,
                 s.birth_place, s.birth_date, s.phone, s.email,
                 c.name AS class_name, d.name AS department_name, s.status
            FROM students s
            LEFT JOIN classes c ON c.id = s.class_id
            LEFT JOIN departments d ON d.id = s.department_id
           WHERE s.deleted_at IS NULL
           ORDER BY c.name, s.full_name
           LIMIT 10000`,
    columns: [
      { key: "nis", label: "NIS", width: 16, pdfWeight: 1 },
      { key: "nisn", label: "NISN", width: 16, pdfWeight: 1 },
      { key: "full_name", label: "Nama Siswa", width: 30, pdfWeight: 2 },
      { key: "gender", label: "Jenis Kelamin", width: 14, pdfWeight: 1 },
      { key: "birth_place", label: "Tempat Lahir", width: 18, pdfWeight: 1.2 },
      { key: "birth_date", label: "Tanggal Lahir", width: 16, pdfWeight: 1 },
      { key: "phone", label: "Telepon", width: 16, pdfWeight: 1 },
      { key: "email", label: "Email", width: 26, pdfWeight: 1.6 },
      { key: "class_name", label: "Kelas", width: 14, pdfWeight: 1 },
      { key: "department_name", label: "Program Keahlian", width: 24, pdfWeight: 1.5 },
      { key: "status", label: "Status", width: 14, pdfWeight: 1 },
    ],
  },
  teachers: {
    title: "Data Guru",
    landscape: true,
    sql: `SELECT t.nip, t.full_name, t.email, t.phone, t.position,
                 t.employment_status,
                 CASE WHEN t.is_active = 1 THEN 'active' ELSE 'inactive' END AS status
            FROM teachers t
           WHERE t.deleted_at IS NULL
           ORDER BY t.full_name
           LIMIT 10000`,
    columns: [
      { key: "nip", label: "NIP", width: 18, pdfWeight: 1 },
      { key: "full_name", label: "Nama Guru", width: 30, pdfWeight: 2 },
      { key: "email", label: "Email", width: 28, pdfWeight: 1.6 },
      { key: "phone", label: "Telepon", width: 16, pdfWeight: 1 },
      { key: "position", label: "Jabatan", width: 20, pdfWeight: 1.2 },
      { key: "employment_status", label: "Status Kepegawaian", width: 20, pdfWeight: 1.2 },
      { key: "status", label: "Status Aktif", width: 14, pdfWeight: 1 },
    ],
  },
  attendance: {
    title: "Data Kehadiran",
    landscape: true,
    sql: `SELECT ar.scanned_at, ses.session_date, ses.start_time,
                 s.nis, s.full_name AS student_name, c.name AS class_name,
                 sub.name AS subject_name, ar.status, ar.source
            FROM attendance_records ar
            JOIN attendance_sessions ses ON ses.id = ar.session_id
            JOIN students s ON s.id = ar.student_id
            LEFT JOIN classes c ON c.id = ses.class_id
            LEFT JOIN subjects sub ON sub.id = ses.subject_id
           ORDER BY ses.session_date DESC, ar.scanned_at DESC
           LIMIT 10000`,
    columns: [
      { key: "session_date", label: "Tanggal Sesi", width: 16, pdfWeight: 1 },
      { key: "start_time", label: "Jam Mulai", width: 12, pdfWeight: 0.8 },
      { key: "scanned_at", label: "Waktu Scan", width: 20, pdfWeight: 1.2 },
      { key: "nis", label: "NIS", width: 16, pdfWeight: 1 },
      { key: "student_name", label: "Nama Siswa", width: 28, pdfWeight: 2 },
      { key: "class_name", label: "Kelas", width: 14, pdfWeight: 1 },
      { key: "subject_name", label: "Mata Pelajaran", width: 22, pdfWeight: 1.4 },
      { key: "status", label: "Status", width: 14, pdfWeight: 1 },
      { key: "source", label: "Sumber", width: 16, pdfWeight: 1 },
    ],
  },
  grades: {
    title: "Data Nilai",
    landscape: true,
    sql: `SELECT s.nis, s.full_name AS student_name, c.name AS class_name,
                 sub.name AS subject_name, gc.name AS component_name,
                 gc.weight, g.score, g.updated_at
            FROM grades g
            JOIN students s ON s.id = g.student_id
            JOIN subjects sub ON sub.id = g.subject_id
            LEFT JOIN classes c ON c.id = g.class_id
            LEFT JOIN grade_components gc ON gc.id = g.component_id
           ORDER BY s.full_name, sub.name
           LIMIT 10000`,
    columns: [
      { key: "nis", label: "NIS", width: 16, pdfWeight: 1 },
      { key: "student_name", label: "Nama Siswa", width: 28, pdfWeight: 2 },
      { key: "class_name", label: "Kelas", width: 14, pdfWeight: 1 },
      { key: "subject_name", label: "Mata Pelajaran", width: 24, pdfWeight: 1.5 },
      { key: "component_name", label: "Komponen", width: 20, pdfWeight: 1.2 },
      { key: "weight", label: "Bobot", width: 12, pdfWeight: 0.8 },
      { key: "score", label: "Nilai", width: 12, pdfWeight: 0.8 },
      { key: "updated_at", label: "Diperbarui", width: 20, pdfWeight: 1.2 },
    ],
  },
  ppdb: {
    title: "Data PPDB",
    landscape: true,
    sql: `SELECT p.registration_no, p.full_name, p.phone, p.email,
                 p.previous_school, d.name AS department_name,
                 p.status, p.submitted_at, p.verified_at
            FROM ppdb_applications p
            LEFT JOIN departments d ON d.id = p.department_id
           ORDER BY p.registration_no
           LIMIT 10000`,
    columns: [
      { key: "registration_no", label: "No. Pendaftaran", width: 20, pdfWeight: 1.2 },
      { key: "full_name", label: "Nama Pendaftar", width: 28, pdfWeight: 2 },
      { key: "phone", label: "Telepon", width: 16, pdfWeight: 1 },
      { key: "email", label: "Email", width: 26, pdfWeight: 1.5 },
      { key: "previous_school", label: "Asal Sekolah", width: 26, pdfWeight: 1.5 },
      { key: "department_name", label: "Program Keahlian", width: 24, pdfWeight: 1.4 },
      { key: "status", label: "Status", width: 16, pdfWeight: 1 },
      { key: "submitted_at", label: "Waktu Dikirim", width: 20, pdfWeight: 1.2 },
      { key: "verified_at", label: "Waktu Verifikasi", width: 20, pdfWeight: 1.2 },
    ],
  },
};

const statusLabels: Record<string, string> = {
  present: "Hadir",
  late: "Terlambat",
  sick: "Sakit",
  permit: "Izin",
  absent: "Alfa",
  active: "Aktif",
  inactive: "Nonaktif",
  graduated: "Lulus",
  transferred: "Pindah",
  draft: "Draf",
  submitted: "Terkirim",
  verifying: "Diverifikasi",
  needs_revision: "Perlu revisi",
  verified: "Terverifikasi",
  accepted: "Diterima",
  rejected: "Ditolak",
};

function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 19).replace("T", " ");
  if (typeof value === "object" && "result" in value) {
    return cellText((value as { result: unknown }).result);
  }
  if (typeof value === "number") return String(value);
  return String(value).trim();
}

function displayValue(key: string, value: unknown): string {
  const text = cellText(value);
  if (!text) return "";
  if (key === "status" && statusLabels[text]) return statusLabels[text];
  return text;
}

function normalizedRows(rows: Record<string, unknown>[], columns: ReportColumn[]) {
  return rows.map((row) => {
    const output: Record<string, string> = {};
    for (const column of columns) output[column.key] = displayValue(column.key, row[column.key]);
    return output;
  });
}

async function buildExcel(definition: ReportDefinition, rows: Record<string, string>[], fileName: string) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "SMK YP 79 Majalaya";
  workbook.title = `Laporan ${definition.title}`;
  const sheet = workbook.addWorksheet("Laporan", { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = definition.columns.map((column) => ({
    header: column.label,
    key: column.key,
    width: column.width,
  }));
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFE4ECF6" },
  };
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: definition.columns.length },
  };
  for (const row of rows) sheet.addRow(row);

  const buffer = await workbook.xlsx.writeBuffer();
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}

function buildPdf(definition: ReportDefinition, rows: Record<string, string>[], fileName: string) {
  return new Promise<NextResponse>((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      layout: definition.landscape ? "landscape" : "portrait",
      margin: 32,
      info: {
        Title: `Laporan ${definition.title}`,
        Author: "SMK YP 79 Majalaya",
        Creator: "Sistem Manajemen Sekolah SMK YP 79 Majalaya",
      },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
    doc.on("error", reject);
    doc.on("end", () => {
      const buffer = Buffer.concat(chunks);
      resolve(
        new NextResponse(new Uint8Array(buffer), {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="${fileName}"`,
          },
        }),
      );
    });

    const margin = doc.page.margins.left;
    const usableWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const maxY = doc.page.height - doc.page.margins.bottom - 16;
    const weightTotal = definition.columns.reduce((sum, column) => sum + (column.pdfWeight ?? 1), 0);
    const widths = definition.columns.map(
      (column) => (usableWidth * (column.pdfWeight ?? 1)) / weightTotal,
    );
    const headerHeight = 18;
    const rowHeight = 17;
    const printedAt = new Intl.DateTimeFormat("id-ID", {
      dateStyle: "long",
      timeStyle: "short",
    }).format(new Date());

    let y = margin;
    doc.font("Helvetica-Bold").fontSize(14).fillColor("#172B4D");
    doc.text(`Laporan ${definition.title}`, margin, y);
    y += 20;
    doc.font("Helvetica").fontSize(8.5).fillColor("#64748B");
    doc.text(`SMK YP 79 Majalaya · Dicetak: ${printedAt}`, margin, y);
    y += 12;
    doc.text(`Menampilkan ${rows.length} baris data dari catatan database (maksimal 10.000 baris).`, margin, y);
    y += 18;

    function drawHeader() {
      doc.rect(margin, y, usableWidth, headerHeight).fill("#E4ECF6");
      let x = margin;
      doc.font("Helvetica-Bold").fontSize(7.5).fillColor("#172B4D");
      definition.columns.forEach((column, index) => {
        doc.text(column.label, x + 4, y + 5, {
          width: widths[index] - 8,
          height: headerHeight - 7,
          ellipsis: true,
        });
        x += widths[index];
      });
      y += headerHeight;
      doc.moveTo(margin, y).lineTo(margin + usableWidth, y).strokeColor("#E2E8F0").stroke();
    }

    drawHeader();

    if (rows.length === 0) {
      doc.font("Helvetica").fontSize(9).fillColor("#64748B");
      doc.text("Tidak ada data untuk laporan ini.", margin, y + 12);
    }

    rows.forEach((row, rowIndex) => {
      if (y + rowHeight > maxY) {
        doc.addPage();
        y = margin;
        drawHeader();
      }
      if (rowIndex % 2 === 1) {
        doc.rect(margin, y, usableWidth, rowHeight).fill("#F8FAFC");
      }
      let x = margin;
      doc.font("Helvetica").fontSize(7.3).fillColor("#172B4D");
      definition.columns.forEach((column, index) => {
        doc.text(row[column.key], x + 4, y + 4, {
          width: widths[index] - 8,
          height: rowHeight - 6,
          ellipsis: true,
        });
        x += widths[index];
      });
      y += rowHeight;
      doc.moveTo(margin, y).lineTo(margin + usableWidth, y).strokeColor("#E2E8F0").stroke();
    });

    doc.end();
  });
}

export async function GET(request: Request) {
  const guard = await apiGuard("reports.export");
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const url = new URL(request.url);
  const parsedType = typeSchema.safeParse(url.searchParams.get("type"));
  const parsedFormat = formatSchema.safeParse(url.searchParams.get("format"));
  if (!parsedType.success || !parsedFormat.success) {
    return NextResponse.json(
      { error: "Pilih jenis laporan (students|teachers|attendance|grades|ppdb) dan format (excel|pdf)." },
      { status: 422 },
    );
  }

  const type = parsedType.data;
  const format = parsedFormat.data;
  const definition = REPORTS[type];
  const rows = await queryAll<Record<string, unknown>>(definition.sql);
  const exportRows = normalizedRows(rows, definition.columns);
  const date = new Date().toISOString().slice(0, 10);
  const fileName = `laporan-${type}-${date}.${format === "excel" ? "xlsx" : "pdf"}`;

  const response =
    format === "excel"
      ? await buildExcel(definition, exportRows, fileName)
      : await buildPdf(definition, exportRows, fileName);

  await logAudit({
    userId: guard.user.id,
    action: "REPORT_EXPORT",
    module: "reports",
    entityType: "report",
    entityId: type,
    detail: `Laporan ${definition.title} diekspor ke ${format.toUpperCase()} (${rows.length} baris).`,
    ipAddress: clientIp(request.headers),
  });

  return response;
}
