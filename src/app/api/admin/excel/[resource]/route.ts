import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { apiGuard, clientIp } from "@/lib/auth";
import { queryAll } from "@/lib/db";
import { hasAnyPermission } from "@/lib/rbac";
import { getResource, validatePayload } from "@/lib/admin/resources";
import {
  createRow,
  databaseError,
  validateReferences,
} from "@/lib/admin/service";

export const runtime = "nodejs";

type Context = { params: Promise<{ resource: string }> };

function fileName(resourceKey: string): string {
  return `data-${resourceKey}-${new Date().toISOString().slice(0, 10)}.xlsx`;
}

export async function GET(request: Request, { params }: Context) {
  const { resource: key } = await params;
  const resource = getResource(key);
  if (!resource) return NextResponse.json({ error: "Resource tidak dikenal." }, { status: 404 });

  const guard = await apiGuard(resource.viewPermission);
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  if (!hasAnyPermission(guard.user.roles, "reports.export")) {
    return NextResponse.json({ error: "Tidak memiliki hak ekspor data." }, { status: 403 });
  }

  const where = resource.exportFilter || "1 = 1";
  const rows = await queryAll<Record<string, unknown>>(
    `SELECT * FROM ${resource.table} WHERE ${where} ORDER BY ${resource.exportOrderBy} LIMIT 10000`,
  );

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "SMK YP 79 Majalaya";
  const sheet = workbook.addWorksheet("Data", { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = resource.fields.map((field) => ({
    header: field.label,
    key: field.key,
    width: Math.min(40, Math.max(16, field.label.length + 6)),
  }));
  sheet.getRow(1).font = { bold: true };

  for (const row of rows) {
    const values: Record<string, unknown> = {};
    for (const field of resource.fields) {
      const value = row[field.key];
      values[field.key] = field.kind === "boolean" ? Number(value) === 1 : (value ?? "");
    }
    sheet.addRow(values);
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileName(resource.key)}"`,
    },
  });
}

function cellValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object" && "result" in value) {
    return cellValue((value as { result: unknown }).result);
  }
  if (typeof value === "number") return String(value);
  return String(value).trim();
}

export async function POST(request: Request, { params }: Context) {
  const { resource: key } = await params;
  const resource = getResource(key);
  if (!resource) return NextResponse.json({ error: "Resource tidak dikenal." }, { status: 404 });

  const guard = await apiGuard(resource.managePermission);
  if ("status" in guard) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "File Excel belum dipilih." }, { status: 400 });
  }
  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: "Ukuran file maksimal 5 MB." }, { status: 413 });
  }

  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(await file.arrayBuffer());
  } catch {
    return NextResponse.json({ error: "File bukan format .xlsx yang valid." }, { status: 400 });
  }

  const sheet = workbook.worksheets[0];
  if (!sheet || sheet.rowCount < 2) {
    return NextResponse.json({ error: "File tidak memiliki baris data." }, { status: 400 });
  }

  const headerRow = sheet.getRow(1);
  const headerToKey = new Map<string, string>();
  for (const field of resource.fields) {
    headerToKey.set(field.label.toLowerCase(), field.key);
    headerToKey.set(field.key.toLowerCase(), field.key);
  }
  const columnToField = new Map<number, string>();
  headerRow.eachCell((cell, columnNumber) => {
    const header = cellValue(cell.value).toLowerCase();
    const fieldKey = headerToKey.get(header);
    if (fieldKey) columnToField.set(columnNumber, fieldKey);
  });

  if (columnToField.size === 0) {
    return NextResponse.json(
      { error: "Header tidak cocok. Gunakan template dari tombol Export Excel." },
      { status: 400 },
    );
  }

  let imported = 0;
  const errors: string[] = [];

  for (let rowNumber = 2; rowNumber <= Math.min(sheet.rowCount, 2001); rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const raw: Record<string, unknown> = {};
    let hasContent = false;
    for (const [columnNumber, fieldKey] of columnToField) {
      const value = cellValue(row.getCell(columnNumber).value);
      if (value) hasContent = true;
      raw[fieldKey] = value;
    }
    if (!hasContent) continue;

    const result = validatePayload(resource, raw);
    if (!result.data) {
      errors.push(`Baris ${rowNumber}: ${Object.values(result.errors ?? {}).join(", ")}`);
      continue;
    }
    const referenceErrors = await validateReferences(resource, result.data);
    if (Object.keys(referenceErrors).length > 0) {
      errors.push(`Baris ${rowNumber}: ${Object.values(referenceErrors).join(", ")}`);
      continue;
    }

    try {
      await createRow(resource, result.data, guard.user.id, clientIp(request.headers));
      imported += 1;
    } catch (error) {
      errors.push(`Baris ${rowNumber}: ${databaseError(error)}`);
    }
  }

  return NextResponse.json({ imported, skipped: errors.length, errors: errors.slice(0, 20) });
}
