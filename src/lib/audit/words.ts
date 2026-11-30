// F2 (28 Nov 2026): the audit log in plain words. Every table the log
// records gets a name a person would use ("Rota assignment", not
// rota_assignments), every field a label ("Person", not person_id), and
// linked records are shown by their name, not their 36-character code.
// tests/unit/f2-audit-words.test.ts checks that every audited table (each
// migration's add_standard_safeguards call) has a name here, so a new table
// can never slip back into database words.

export type Area = { key: string; label: string; tables: readonly string[] };

/** The Area drop-down, in the menu's order. */
export const AREAS: readonly Area[] = [
  { key: "items", label: "Items and stock", tables: ["items", "labels", "label_print_runs", "stock_movements", "stocktakes", "stocktake_scans", "stocktake_differences", "item_categories", "locations", "companies", "product_models", "asset_documents"] },
  { key: "assets", label: "Assets and disposals", tables: ["asset_events", "vehicles", "vehicle_renewals"] },
  { key: "people", label: "Staff and volunteers", tables: ["people", "person_roles", "sections", "vetting_records", "training_records", "training_types"] },
  { key: "policies", label: "Policies and sign-offs", tables: ["policies", "policy_versions", "policy_required_roles", "policy_signoffs"] },
  { key: "renewals", label: "Renewals and reminders", tables: ["renewals", "renewal_dates", "reminder_runs", "reminder_deliveries", "reminder_retries", "reminder_run_recipients", "reminders_sent"] },
  { key: "rota", label: "Rota", tables: ["rota_weeks", "rota_assignments", "rota_publications", "rota_slot_types", "rota_templates", "rota_template_slots", "rota_template_uses", "prayer_times"] },
  { key: "maintenance", label: "Maintenance tickets", tables: ["maintenance_tickets", "maintenance_ticket_events"] },
  { key: "expenses", label: "Expenses", tables: ["expense_claims", "expense_decisions", "expense_files", "expense_repayments", "expense_repayment_claims", "expense_categories", "expense_funds", "board_report_copies", "app_settings", "app_setting_changes"] },
  { key: "library", label: "Library", tables: ["library_books", "library_copies", "library_copy_entries", "library_borrowers", "library_loans", "library_loan_entries"] },
  { key: "registers", label: "Service registers", tables: ["funeral_entries", "shahada_entries", "nikah_entries"] },
  { key: "accounts", label: "Sign-in accounts", tables: ["app_users", "account_events", "roles"] },
];

/** What one record of each table is called. */
export const THING: Record<string, string> = {
  account_events: "Account event",
  app_setting_changes: "Setting change request",
  app_settings: "Setting",
  app_users: "Sign-in account",
  asset_documents: "Document",
  asset_events: "Asset entry (move, damage, missing, disposal)",
  board_report_copies: "Board report final copy",
  companies: "Company",
  expense_categories: "Spend category",
  expense_claims: "Expense claim",
  expense_decisions: "Expense decision",
  expense_files: "Receipt file",
  expense_funds: "Fund",
  expense_repayment_claims: "Claim in a repayment",
  expense_repayments: "Repayment",
  funeral_entries: "Funeral register entry",
  item_categories: "Category",
  items: "Item",
  label_print_runs: "Label sheet",
  labels: "Label",
  library_books: "Library book",
  library_borrowers: "Borrower",
  library_copies: "Book copy",
  library_copy_entries: "Book copy entry",
  library_loan_entries: "Loan entry",
  library_loans: "Loan",
  locations: "Place",
  maintenance_ticket_events: "Ticket step",
  maintenance_tickets: "Maintenance ticket",
  nikah_entries: "Nikah register entry",
  people: "Person",
  person_roles: "Role in the directory",
  policies: "Policy",
  policy_required_roles: "Roles that must sign a policy",
  policy_signoffs: "Policy sign-off",
  policy_versions: "Policy version",
  prayer_times: "Prayer times",
  product_models: "Make and model",
  reminder_deliveries: "Reminder email",
  reminder_retries: "Reminder email retry",
  reminder_run_recipients: "Who a reminder email was for",
  reminder_runs: "Daily reminder run",
  reminders_sent: "Reminder sent",
  renewal_dates: "Renewal date",
  renewals: "Renewal",
  roles: "Role",
  rota_assignments: "Rota assignment",
  rota_publications: "Rota publication",
  rota_slot_types: "Slot type",
  rota_template_slots: "Rota template slot",
  rota_template_uses: "Rota template used",
  rota_templates: "Rota template",
  rota_weeks: "Rota week",
  sections: "Section",
  shahada_entries: "Shahada register entry",
  stock_movements: "Stock entry",
  stocktake_differences: "Stocktake difference",
  stocktake_scans: "Stocktake scan",
  stocktakes: "Stocktake",
  training_records: "Training record",
  training_types: "Training type",
  vehicle_renewals: "Vehicle renewal",
  vehicles: "Vehicle",
  vetting_records: "Garda vetting record",
};

/** The service registers: the log shows their number only, never names (Phase 6 privacy). */
export const PRIVATE_TABLES = new Set(["funeral_entries", "shahada_entries", "nikah_entries"]);

const ACTION: Record<string, string> = { insert: "added", update: "changed", delete: "removed" };

/** "Rota assignment added". */
export function headline(table: string, action: string): string {
  return `${THING[table] ?? "Record"} ${ACTION[action] ?? "changed"}`;
}

/** The table names of one area, or every table for "". */
export function tablesOf(area: string): readonly string[] | null {
  return AREAS.find((a) => a.key === area)?.tables ?? null;
}

/** Fields that are bookkeeping, shown once at the top of an entry, never as a change. */
export const ALWAYS = new Set(["id", "created_at", "created_by", "updated_at", "updated_by"]);

/** Labels that a plain rewrite of the field name would get wrong. */
const LABEL: Record<string, string> = {
  amount_cents: "Amount",
  cost_cents: "Cost",
  vat_cents: "VAT",
  value_cents: "Value",
  sale_price_cents: "Sale price",
  app_user_id: "Sign-in account",
  label_serial: "Label number",
  maker_serial: "Maker's serial number",
  nct_needed: "NCT needed",
  isbn: "ISBN",
  asr: "Asr",
  dhuhr: "Dhuhr",
  fajr: "Fajr",
  isha: "Isha",
  maghrib: "Maghrib",
  jumuah_1: "First Jumu'ah",
  jumuah_2: "Second Jumu'ah",
  file_path: "File",
  file_path_ar: "Arabic file",
  photo_path: "Photo",
  scan_path: "Scanned sheet",
  frozen_copy: "Final copy",
  wali_name: "Wali",
  on_duty_person_ids: "On duty",
  temporary_password_until: "Temporary password works until",
  same_name_confirmed: "Same name confirmed",
  seen_warnings: "Warnings seen",
  restricted: "Restricted",
  kinds: "Kinds",
  usual_years: "Usual years",
};

/** "person_id" → "Person", "expected_location_id" → "Expected location". */
export function fieldLabel(field: string): string {
  if (LABEL[field]) return LABEL[field];
  const words = field
    .replace(/_person_id$/, "")
    .replace(/_company_id$/, "_company")
    .replace(/_ids?$/, "")
    .replace(/_cents$/, "")
    .replace(/_/g, " ")
    .trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Where a field's code points to, so its name can be shown instead. */
export type Ref = "people" | "locations" | "items" | "accounts" | "companies" | "item_categories" | "expense_categories" | "expense_funds" | "rota_slot_types" | "rota_weeks" | "policies" | "vehicles" | "renewals" | "library_books" | "training_types" | "sections";

export function refOf(table: string, field: string): Ref | null {
  if (field === "on_duty_person_ids" || /(^|_)person_id$/.test(field) || field === "person_id") return "people";
  if (/(^|_)location_id$/.test(field)) return "locations";
  if (field === "item_id") return "items";
  if (/_by$/.test(field) || field === "app_user_id" || field === "account_id" || field === "recipient_id" || field === "used_by" || field === "entered_by") return "accounts";
  if (/company_id$/.test(field)) return "companies";
  if (field === "category_id") return table.startsWith("expense") ? "expense_categories" : "item_categories";
  if (field === "fund_id" || field === "suggested_fund_id") return "expense_funds";
  if (field === "slot_type_id") return "rota_slot_types";
  if (field === "week_id") return "rota_weeks";
  if (field === "policy_id") return "policies";
  if (field === "vehicle_id") return "vehicles";
  if (field === "renewal_id") return "renewals";
  if (field === "book_id") return "library_books";
  if (field === "training_type_id") return "training_types";
  if (field === "section_id") return "sections";
  return null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

/** Where the record itself can be opened, when it has a page. */
export function recordHref(table: string, recordId: string, values: Record<string, unknown>): string | null {
  const id = encodeURIComponent(recordId);
  switch (table) {
    case "items":
      return `/items/${id}`;
    case "people":
      return `/people/${id}`;
    case "locations":
      return `/places/${id}`;
    case "companies":
      return `/companies/${id}`;
    case "product_models":
      return `/models/${id}`;
    case "policies":
      return `/policies/${id}`;
    case "vehicles":
      return `/vehicles/${id}`;
    case "renewals":
      return `/renewals/${id}`;
    case "maintenance_tickets":
      return `/tickets/${id}`;
    case "expense_claims":
      return `/expenses/${id}`;
    case "library_books":
      return `/library/books/${id}`;
    case "library_copies":
      return `/library/copies/${id}`;
    case "app_users":
      return `/accounts/${id}`;
    case "funeral_entries":
    case "shahada_entries":
    case "nikah_entries": {
      const first = values.first_id ?? recordId;
      const kind = table === "funeral_entries" ? "funerals" : table === "shahada_entries" ? "shahada" : "nikah";
      return `/registers/${kind}/${encodeURIComponent(String(first))}`;
    }
    default:
      return null;
  }
}
