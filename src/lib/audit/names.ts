// F2 (28 Nov 2026): the names behind the codes on one page of the audit log.
// Every code on the page that points to a person, place, item, account and so
// on is looked up once, in one question per kind, as the signed-in Super
// Admin (the database's own rules apply). A code that cannot be found is
// shown as "a record no longer shown", never as the code itself.
import type { SupabaseClient } from "@supabase/supabase-js";
import { formatDate, formatDateTime } from "@/lib/items/rules";
import { ALWAYS, fieldLabel, isUuid, PRIVATE_TABLES, refOf, type Ref } from "./words";

export type LogEntry = {
  id: number;
  table_name: string;
  record_id: string;
  action: string;
  changed_by: string | null;
  changed_by_name: string | null;
  changed_at: string;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown>;
};

/** Where each kind of code is looked up, and which column is its name. */
const SOURCE: Record<Ref, { from: string; name: string; key?: string }> = {
  people: { from: "people", name: "full_name" },
  locations: { from: "locations", name: "name" },
  items: { from: "items", name: "name" },
  accounts: { from: "app_users", name: "display_name" },
  companies: { from: "companies", name: "name" },
  item_categories: { from: "item_categories", name: "name" },
  expense_categories: { from: "expense_categories", name: "name" },
  expense_funds: { from: "expense_funds", name: "name" },
  rota_slot_types: { from: "rota_slot_types", name: "name" },
  rota_weeks: { from: "rota_weeks", name: "week_start" },
  policies: { from: "policies", name: "title" },
  vehicles: { from: "vehicles", name: "registration" },
  renewals: { from: "renewals", name: "title" },
  library_books: { from: "library_books", name: "title" },
  training_types: { from: "training_types", name: "name" },
  sections: { from: "sections", name: "name" },
};

export type Names = Map<string, string>;
const key = (ref: Ref, id: string) => `${ref}:${id}`;

/** One lookup per kind for every code on the page. */
export async function namesFor(supabase: SupabaseClient, entries: LogEntry[]): Promise<Names> {
  const wanted = new Map<Ref, Set<string>>();
  const want = (ref: Ref | null, v: unknown) => {
    if (!ref) return;
    for (const one of Array.isArray(v) ? v : [v]) if (isUuid(one)) (wanted.get(ref) ?? wanted.set(ref, new Set()).get(ref)!).add(one);
  };
  for (const e of entries) {
    if (PRIVATE_TABLES.has(e.table_name)) continue;
    for (const values of [e.new_values, e.old_values ?? {}]) for (const [f, v] of Object.entries(values)) want(refOf(e.table_name, f), v);
  }
  const names: Names = new Map();
  await Promise.all(
    [...wanted].map(async ([ref, ids]) => {
      const s = SOURCE[ref];
      const { data } = await supabase.from(s.from).select(`id, ${s.name}`).in("id", [...ids]);
      for (const row of (data ?? []) as unknown as Record<string, unknown>[]) {
        const raw = row[s.name];
        names.set(key(ref, String(row.id)), ref === "rota_weeks" ? `week of ${formatDate(String(raw))}` : String(raw ?? ""));
      }
    }),
  );
  return names;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

/** One value in words: a name, a date, an amount in euro, Yes or No. */
export function valueWords(table: string, field: string, v: unknown, names: Names): string {
  if (v === null || v === undefined || v === "") return "(empty)";
  const ref = refOf(table, field);
  if (ref) {
    const list = Array.isArray(v) ? v : [v];
    return list.map((one) => (isUuid(one) ? (names.get(key(ref, one)) ?? "a record no longer shown") : String(one))).join(", ");
  }
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (/_cents$/.test(field) && typeof v === "number") return `€${(v / 100).toLocaleString("en-IE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (/path(_ar)?$/.test(field)) return "a file";
  if (typeof v === "string" && DATE.test(v)) return formatDate(v);
  if (typeof v === "string" && STAMP.test(v)) return formatDateTime(v);
  if (isUuid(v)) return "a linked record";
  if (Array.isArray(v)) return v.map((x) => (isUuid(x) ? "a linked record" : String(x))).join(", ");
  if (typeof v === "object") return "(details)";
  const s = String(v);
  return s.length > 80 ? `${s.slice(0, 77)}…` : s;
}

/** What changed, as label and words: "Status: Open → Closed". Registers show nothing here. */
export function changeLines(e: LogEntry, names: Names): string[] {
  if (PRIVATE_TABLES.has(e.table_name)) return [];
  const w = (f: string, v: unknown) => valueWords(e.table_name, f, v, names);
  if (e.action === "insert") {
    return Object.entries(e.new_values)
      .filter(([k, v]) => !ALWAYS.has(k) && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0))
      .slice(0, 8)
      .map(([k, v]) => `${fieldLabel(k)}: ${w(k, v)}`);
  }
  const before = e.old_values ?? {};
  return Object.keys(e.new_values)
    .filter((k) => !ALWAYS.has(k) && JSON.stringify(before[k]) !== JSON.stringify(e.new_values[k]))
    .map((k) => `${fieldLabel(k)}: ${w(k, before[k])} → ${w(k, e.new_values[k])}`);
}

/** The raw lines, for "Technical details" (never for the service registers). */
export function rawLines(e: LogEntry): string[] {
  if (PRIVATE_TABLES.has(e.table_name)) return [];
  const show = (v: unknown) => (v === null || v === undefined ? "(empty)" : typeof v === "string" ? v : JSON.stringify(v));
  if (e.action === "insert") return Object.entries(e.new_values).map(([k, v]) => `${k}: ${show(v)}`);
  const before = e.old_values ?? {};
  return Object.keys(e.new_values)
    .filter((k) => JSON.stringify(before[k]) !== JSON.stringify(e.new_values[k]))
    .map((k) => `${k}: ${show(before[k])} → ${show(e.new_values[k])}`);
}
