import type { FirmType, Guest, Relationship } from "./types";

/** RFC 4180-style CSV parser (quotes, escaped quotes, CRLF). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((x) => x.trim() !== ""));
}

export function csvEscape(v: unknown): string {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: unknown[][]): string {
  return rows.map((r) => r.map(csvEscape).join(",")).join("\r\n");
}

export const GUEST_COLUMNS = ["name", "title", "firm", "firm_type", "aum_band", "relationship", "city", "signals", "notes"] as const;
const REQUIRED = ["name", "title", "firm", "firm_type", "relationship"];

const FIRM_TYPES: Record<string, FirmType> = {
  pe: "PE",
  "private equity": "PE",
  "fund admin": "Fund admin",
  "fund administrator": "Fund admin",
  "fund administration": "Fund admin",
  admin: "Fund admin",
  "family office": "Family office",
  fo: "Family office",
  vc: "VC",
  "venture capital": "VC",
};
const RELATIONSHIPS: Record<string, Relationship> = { client: "Client", prospect: "Prospect", partner: "Partner" };

export interface CsvImportResult {
  ok: boolean;
  guests: Guest[];
  errors: string[];
  warnings: string[];
}

export function guestsFromCsv(text: string, makeId: () => string): CsvImportResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  let rows: string[][];
  try {
    rows = parseCsv(text);
  } catch {
    return { ok: false, guests: [], errors: ["We could not read that file. Please save it as a CSV (comma-separated) and try again."], warnings };
  }
  if (rows.length < 2) {
    return { ok: false, guests: [], errors: ["The file needs a header row and at least one guest. Download the template to see the format."], warnings };
  }
  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  const missing = REQUIRED.filter((c) => !header.includes(c));
  if (missing.length) {
    return {
      ok: false,
      guests: [],
      errors: [`Missing required column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}. Expected columns: ${GUEST_COLUMNS.join(", ")}.`],
      warnings,
    };
  }
  const optionalMissing = GUEST_COLUMNS.filter((c) => !header.includes(c) && !REQUIRED.includes(c));
  if (optionalMissing.length) warnings.push(`Optional column${optionalMissing.length > 1 ? "s" : ""} not found and left blank: ${optionalMissing.join(", ")}.`);
  const col = (r: string[], name: string) => {
    const i = header.indexOf(name);
    return i >= 0 ? (r[i] ?? "").trim() : "";
  };
  const guests: Guest[] = [];
  rows.slice(1).forEach((r, idx) => {
    const line = idx + 2;
    const name = col(r, "name");
    if (!name) {
      warnings.push(`Row ${line} skipped: no name.`);
      return;
    }
    const ftRaw = col(r, "firm_type").toLowerCase();
    const firmType = FIRM_TYPES[ftRaw];
    const relRaw = col(r, "relationship").toLowerCase();
    const relationship = RELATIONSHIPS[relRaw];
    if (!firmType) warnings.push(`Row ${line} (${name}): firm_type "${col(r, "firm_type")}" not recognized, set to PE. Use PE, Fund admin, Family office or VC.`);
    if (!relationship) warnings.push(`Row ${line} (${name}): relationship "${col(r, "relationship")}" not recognized, set to Prospect. Use Client, Prospect or Partner.`);
    guests.push({
      id: makeId(),
      name,
      title: col(r, "title"),
      firm: col(r, "firm"),
      firmType: firmType ?? "PE",
      aumBand: col(r, "aum_band") || "Unknown",
      relationship: relationship ?? "Prospect",
      city: col(r, "city"),
      signals: col(r, "signals")
        .split(";")
        .map((s) => s.trim())
        .filter(Boolean),
      notes: col(r, "notes"),
      status: "Shortlisted",
      engagedWithPost: false,
      meetingBooked: false,
      pipeline: 0,
    });
  });
  if (!guests.length) errors.push("No guests found in the file. Each row needs at least a name.");
  if (guests.length > 500) {
    errors.push("That file has more than 500 rows. Please trim it to your shortlist first.");
  }
  return { ok: errors.length === 0, guests: errors.length ? [] : guests, errors, warnings };
}

export function csvTemplate(): string {
  return toCsv([
    [...GUEST_COLUMNS],
    ["Alex Sample", "Chief Financial Officer", "Example Ridge Capital", "PE", "$5-10B", "Prospect", "New York", "Closed Fund III in Q1;Hiring 2 fund accountants", "Met at a conference"],
    ["Jamie Example", "Head of Fund Accounting", "Sample Fund Services", "Fund admin", "$10-25B", "Partner", "New York", "Speaking at a private markets ops conference", ""],
  ]);
}
