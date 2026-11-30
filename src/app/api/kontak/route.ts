import { NextResponse } from "next/server";
import { z } from "zod";
import { execute } from "@/lib/db";
import { clientIp } from "@/lib/auth";

export const runtime = "nodejs";

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email(),
  subject: z.string().trim().max(150).optional().default(""),
  message: z.string().trim().min(5).max(2000),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Periksa kembali data yang dikirim." }, { status: 422 });
  }
  const { name, email, subject, message } = parsed.data;
  await execute(
    `INSERT INTO contact_messages (id, name, email, subject, message)
     VALUES (?, ?, ?, ?, ?)`,
    [crypto.randomUUID(), name, email, subject, message],
  );
  await execute(
    `INSERT INTO audit_logs (id, action, module, entity_type, detail, ip_address)
     VALUES (?, 'CONTACT_MESSAGE', 'kontak', 'contact_message', ?, ?)`,
    [crypto.randomUUID(), `Pesan dari ${name}`, clientIp(request.headers)],
  );
  return NextResponse.json({ ok: true }, { status: 201 });
}
