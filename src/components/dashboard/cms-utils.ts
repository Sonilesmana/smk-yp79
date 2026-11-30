import { createElement, type ChangeEvent, type ReactNode } from "react";

export type CmsRow = Record<string, unknown>;

export type SelectOption = { value: string; label: string };

export type FieldKind =
  | "text"
  | "textarea"
  | "richtext"
  | "select"
  | "date"
  | "datetime"
  | "number"
  | "checkbox";

export type CmsField = {
  key: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
  help?: string;
  options?: SelectOption[];
  wide?: boolean;
  placeholder?: string;
  /** Kirim NULL ketika kosong (kolom opsional/FK). */
  nullable?: boolean;
};

export type FormState = Record<string, string | number | boolean>;

export function asText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

export function asBool(value: unknown): boolean {
  return value === true || Number(value) === 1;
}

export function asNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Ubah nilai dari database menjadi nilai yang bisa dipakai input HTML. */
export function toForm(row: CmsRow | null, fields: CmsField[]): FormState {
  const form: FormState = {};
  for (const field of fields) {
    const raw = row?.[field.key];
    if (field.kind === "checkbox") {
      form[field.key] = asBool(raw);
      continue;
    }
    if (field.kind === "number") {
      form[field.key] = asNumber(raw);
      continue;
    }
    const value = asText(raw);
    if (field.kind === "date") form[field.key] = value.slice(0, 10);
    else if (field.kind === "datetime") form[field.key] = value.replace(" ", "T").slice(0, 16);
    else form[field.key] = value;
  }
  return form;
}

/** Ubah state form menjadi payload JSON yang siap dikirim ke route handler. */
export function toPayload(form: FormState, fields: CmsField[]): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const field of fields) {
    const value = form[field.key];
    if (field.kind === "checkbox") {
      payload[field.key] = Boolean(value);
      continue;
    }
    if (field.kind === "number") {
      payload[field.key] = asNumber(value);
      continue;
    }
    const text = asText(value).trim();
    if (!text && field.nullable) {
      payload[field.key] = null;
      continue;
    }
    payload[field.key] = field.kind === "datetime" ? normalizeDateTimeInput(text) : text;
  }
  return payload;
}

/** Terima nilai datetime-local maupun format datetime SQLite. */
export function normalizeDateTimeInput(value: string | null | undefined): string | null {
  const text = (value ?? "").trim();
  if (!text) return null;
  const normalized = text.replace("T", " ").slice(0, 19);
  return normalized || null;
}

export function nowTimestamp(): string {
  return new Date().toISOString().slice(0, 19).replace("T", " ");
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): boolean {
  return typeof value === "string" && UUID_RE.test(value.trim());
}

/** Fetch JSON dengan pesan error dari route handler. */
export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const data = (await response.json().catch(() => ({}))) as T & {
    error?: string;
    details?: Record<string, string>;
  };
  if (!response.ok) {
    const details = data.details ? ` (${Object.values(data.details).join(" ")})` : "";
    throw new Error(`${data.error || "Permintaan gagal."}${details}`);
  }
  return data;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Terjadi kesalahan.";
}

/**
 * Field renderer tanpa JSX sehingga bisa disimpan di file .ts.
 * Dipakai bersama oleh semua manager CMS agar tampilan formulir konsisten.
 */
export function renderFields({
  fields,
  form,
  errors,
  idPrefix,
  onChange,
}: {
  fields: CmsField[];
  form: FormState;
  errors?: Record<string, string>;
  idPrefix: string;
  onChange: (key: string, value: string | number | boolean) => void;
}): ReactNode[] {
  return fields.map((field) => {
    const id = `${idPrefix}-${field.key}`;
    const error = errors?.[field.key];
    const value = form[field.key];
    let control: ReactNode;

    if (field.kind === "checkbox") {
      control = createElement(
        "label",
        { key: `${id}-label`, className: "inline-flex items-center gap-2" },
        createElement("input", {
          id,
          type: "checkbox",
          checked: Boolean(value),
          onChange: (event: ChangeEvent<HTMLInputElement>) => onChange(field.key, event.target.checked),
          className: "h-4 w-4 rounded border-line text-brand-blue",
        }),
        createElement("span", { className: "text-sm text-muted" }, "Ya"),
      );
    } else if (field.kind === "select") {
      control = createElement(
        "select",
        {
          id,
          className: "input",
          value: asText(value),
          onChange: (event: ChangeEvent<HTMLSelectElement>) => onChange(field.key, event.target.value),
        },
        ...(field.nullable
          ? [createElement("option", { key: "__empty", value: "" }, "— Pilih —")]
          : []),
        ...(field.options ?? []).map((option) =>
          createElement("option", { key: option.value, value: option.value }, option.label),
        ),
      );
    } else if (field.kind === "textarea" || field.kind === "richtext") {
      control = createElement("textarea", {
        id,
        className: "input",
        rows: field.kind === "richtext" ? 8 : 3,
        value: asText(value),
        placeholder: field.placeholder,
        onChange: (event: ChangeEvent<HTMLTextAreaElement>) => onChange(field.key, event.target.value),
      });
    } else {
      const type =
        field.kind === "date"
          ? "date"
          : field.kind === "datetime"
            ? "datetime-local"
            : field.kind === "number"
              ? "number"
              : "text";
      control = createElement("input", {
        id,
        type,
        className: "input",
        value: field.kind === "number" ? String(asNumber(value)) : asText(value),
        placeholder: field.placeholder,
        onChange: (event: ChangeEvent<HTMLInputElement>) =>
          onChange(field.key, field.kind === "number" ? Number(event.target.value) : event.target.value),
      });
    }

    return createElement(
      "div",
      { key: field.key, className: field.wide ? "sm:col-span-2" : "" },
      createElement(
        "label",
        { className: "label", htmlFor: id },
        field.label,
        field.required ? " *" : "",
      ),
      control,
      field.help && !error
        ? createElement("p", { key: "help", className: "mt-1 text-[11px] text-muted" }, field.help)
        : null,
      error
        ? createElement("p", { key: "error", className: "mt-1 text-[11px] font-semibold text-danger" }, error)
        : null,
    );
  });
}
