// The audit log screen (Round C5, PLAN.md 3): every change made in the
// system, newest first, for Super Admins only. Read-only: the log itself
// can never be changed or deleted, by anyone (migration 0001).
// F2 (28 Nov 2026): in plain words. Filters by area, by who and by kind of
// change (drop-downs that apply by themselves on a PC), names instead of
// codes, dates in Irish time, a link to the record where it has a page, and
// the raw lines folded away under "Technical details". The service
// registers show their number only, never what an entry says.
import type { Metadata } from "next";
import Link from "next/link";
import { CannotSee, fieldClass, PageHeader, Pagination, PageShell } from "@/components/ui";
import { FilterFold } from "@/components/ui/filter-fold";
import { MAY_MANAGE_ACCOUNTS } from "@/lib/accounts/rules";
import { changeLines, namesFor, rawLines, type LogEntry } from "@/lib/audit/names";
import { AREAS, headline, PRIVATE_TABLES, recordHref, tablesOf } from "@/lib/audit/words";
import { requireAdmin } from "@/lib/auth/current-admin";
import { formatDateTime } from "@/lib/items/rules";
import { pageRows } from "@/lib/supabase/page-rows";
import { createClient } from "@/lib/supabase/server";
import { PAGE_SIZE, readPage } from "@/lib/ui/text";

export const metadata: Metadata = { title: "Audit Log | ICCI Control Dashboard" };

const KINDS: Record<string, string> = { insert: "Added", update: "Changed" };

export default function AuditLogPage(props: PageProps<"/audit-log">) {
  return (
    <PageShell width="wide">
      <List searchParams={props.searchParams} />
    </PageShell>
  );
}

async function List({ searchParams }: { searchParams: PageProps<"/audit-log">["searchParams"] }) {
  const me = await requireAdmin();
  if (!MAY_MANAGE_ACCOUNTS.includes(me.roleCode)) return <CannotSee area="audit-log" title="Audit Log" />;
  const params = await searchParams;
  const one = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : "");
  const area = tablesOf(one("area")) ? one("area") : "";
  const kind = one("kind") in KINDS ? one("kind") : "";
  const supabase = await createClient();
  const { data: accounts } = await supabase.from("app_users").select("id, display_name").order("display_name");
  const people = (accounts ?? []) as { id: string; display_name: string }[];
  const who = people.some((p) => p.id === one("who")) ? one("who") : "";

  const shown = await pageRows<LogEntry>(readPage(params.page), PAGE_SIZE, (from, to) => {
    let q = supabase
      .from("audit_log_list")
      .select("id, table_name, record_id, action, changed_by, changed_by_name, changed_at, old_values, new_values", { count: "exact" })
      .order("id", { ascending: false })
      .range(from, to);
    const tables = tablesOf(area);
    if (tables) q = q.in("table_name", [...tables]);
    if (kind) q = q.eq("action", kind);
    if (who) q = q.eq("changed_by", who);
    return q;
  });
  const names = await namesFor(supabase, shown.rows);
  const filters = { ...(area && { area }), ...(kind && { kind }), ...(who && { who }) };
  const pageLink = (n: number) => `/audit-log?${new URLSearchParams({ ...filters, ...(n > 1 && { page: String(n) }) })}`;
  const filtered = Object.keys(filters).length > 0;

  return (
    <>
      <PageHeader title="Audit Log" subtitle="Every change made in the system, newest first: what, when and by whom. Nothing here can be changed or deleted, by anyone." />
      <form method="get" data-folded="true" className="list-filters mt-2 grid gap-3 sm:grid-cols-3" role="search" aria-label="Filter the audit log">
        <label>
          <span className="font-semibold">Area</span>
          <select name="area" defaultValue={area} className={fieldClass}>
            <option value="">Every area</option>
            {AREAS.map((a) => (
              <option key={a.key} value={a.key}>
                {a.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="font-semibold">By whom</span>
          <select name="who" defaultValue={who} className={fieldClass}>
            <option value="">Anyone</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.display_name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="font-semibold">Kind of change</span>
          <select name="kind" defaultValue={kind} className={fieldClass}>
            <option value="">Added or changed</option>
            {Object.entries(KINDS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-3">
          <button type="submit" className="inline-flex min-h-11 items-center justify-center rounded-[10px] bg-icci-green-dark px-4 py-2 font-semibold text-white!">
            Show
          </button>
          {filtered && (
            <Link href="/audit-log" className="inline-flex min-h-11 items-center px-2 font-semibold">
              Show everything
            </Link>
          )}
        </div>
        <FilterFold />
      </form>
      <p className="mt-4 text-[15px] text-icci-ink-60" data-testid="audit-count">
        {shown.total.toLocaleString("en-IE")} {shown.total === 1 ? "entry" : "entries"}
      </p>
      <ol className="mt-3 space-y-3" data-testid="audit-entries">
        {shown.rows.map((e) => {
          const lines = changeLines(e, names);
          const raw = rawLines(e);
          const href = recordHref(e.table_name, e.record_id, e.new_values);
          const number = PRIVATE_TABLES.has(e.table_name) ? String(e.new_values.number ?? "") : "";
          return (
            <li key={e.id} className="rounded-xl border border-icci-line bg-white p-4 shadow-card" data-testid="audit-entry" data-table={e.table_name}>
              <p>
                <span className="font-semibold text-icci-green-dark">{headline(e.table_name, e.action)}</span>
                {number && <span className="code-tag ml-2">{number}</span>} · {formatDateTime(e.changed_at)} · {e.changed_by_name ?? (e.changed_by ? "an account" : "the system")}
              </p>
              {lines.length > 0 && (
                <ul className="mt-1 list-disc pl-5 text-[15px]" dir="auto">
                  {lines.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              )}
              {number && <p className="mt-1 text-sm text-icci-ink-60">What the entry says is kept in the register itself, not here.</p>}
              <div className="mt-1 flex flex-wrap items-center gap-x-4">
                {href && (
                  <Link href={href} className="inline-flex min-h-11 items-center text-[15px] font-semibold">
                    Open it
                  </Link>
                )}
                {raw.length > 0 && (
                  <details className="text-sm">
                    <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-icci-ink-60">Technical details</summary>
                    <p className="font-mono text-xs text-icci-ink-60">
                      {e.table_name} · record {e.record_id}
                    </p>
                    <ul className="mt-1 font-mono text-xs break-all text-icci-ink-60">
                      {raw.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {shown.total > PAGE_SIZE && <Pagination page={shown.page} size={PAGE_SIZE} total={shown.total} hrefFor={pageLink} />}
    </>
  );
}
