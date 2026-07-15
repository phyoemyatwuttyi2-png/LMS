import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function parseDateInput(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

export function startOfDay(date: Date | string): Date {
  const parsed = typeof date === "string" ? new Date(date) : new Date(date);
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

export function endOfDay(date: Date | string): Date {
  const parsed = typeof date === "string" ? new Date(date) : new Date(date);
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 23, 59, 59, 999);
}

export function toDateOnlyString(date: Date | string | null | undefined): string | null {
  if (!date) return null;
  const parsed = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) return null;
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatDate(date: Date | string) {
  const d = new Date(date);
  const day = String(d.getDate()).padStart(2, "0");
  const month = d.toLocaleString("en", { month: "short" });
  const year = String(d.getFullYear()).slice(-2);
  return `${day}-${month}-${year}`;
}

export function formatDateTime(date: Date | string) {
  const d = new Date(date);
  const day = String(d.getDate()).padStart(2, "0");
  const month = d.toLocaleString("en", { month: "short" });
  const year = String(d.getFullYear()).slice(-2);
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${day}-${month}-${year} ${hours}:${minutes}`;
}

export function formatDateShort(date: Date | string) {
  return formatDate(date);
}

export function normalizeName(value?: string | null) {
  return value?.toString().trim().toLowerCase() || "";
}

const TEAM_NAME_STOPWORDS = /\b(department|dept|division|div|team|office|group|unit|section)\b/gi;

export function normalizeTeamName(value?: string | null) {
  if (!value) return "";
  return value
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[\u2013\u2014\-_.]/g, " ")
    .replace(/\s+/g, " ")
    .replace(TEAM_NAME_STOPWORDS, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function teamNameAcronym(value?: string | null) {
  if (!value) return "";
  return value
    .toString()
    .trim()
    .toUpperCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("");
}

export function areTeamNamesEquivalent(first?: string | null, second?: string | null) {
  const a = normalizeTeamName(first);
  const b = normalizeTeamName(second);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.includes(b) || b.includes(a)) return true;
  const acronymA = teamNameAcronym(first);
  const acronymB = teamNameAcronym(second);
  return Boolean(acronymA && acronymB && acronymA === acronymB);
}
