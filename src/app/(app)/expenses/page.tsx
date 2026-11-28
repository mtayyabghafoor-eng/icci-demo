// Expenses (slices P5.2 to P5.4): three tabs.
//   * Waiting: claims and corrections waiting for a decision, oldest first,
//     with the ones this admin may decide marked "For you".
//   * Awaiting repayment: approved claims of someone's own money not yet
//     paid back, grouped by person with a total; tick several and record
//     one repayment.
//   * All: every claim entered in a chosen month, newest first.
// Super Admin, Centre Admin and Finance.
import { Receipt } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CannotSee, EmptyState, fieldClass, LinkButton, Notice, PageHeader, PageShell, Pagination, StatusPill } from "@/components/ui";
import { FilterFold } from "@/components/ui/filter-fold";
import { requireAdmin } from "@/lib/auth/current-admin";
import {
  claimNumber,
  mayDecide,
  monthName,
  monthRange,
  parseClaimNumber,
  PAYMENT_SHORT,
  recentMonths,
  STATE_LABEL,
  todayInDublin,
  type ClaimRow,
  type EntryRow,
} from "@/lib/expenses/claims";
import { MAY_HANDLE_EXPENSES } from "@/lib/expenses/rules";
import { formatDate, formatEuro } from "@/lib/items/rules";
import { dublinMidnight } from "@/lib/time/dublin";
import { createClient } from "@/lib/supabase/server";
import { PAGE_SIZE, pageOf, readPage } from "@/lib/ui/text";
import { cx } from "@/lib/ui/text";
import { loadClaims, loadCorrectedBy, loadExpenseNames, loadWaiting, paidByText, type ExpenseNames } from "./data";
import { RepaymentForm } from "./forms";
import { ExpenseLinkNote } from "./link-note";

export const metadata: Metadata = { title: "Expenses | ICCI Control Dashboard" };

const TABS = [
  { key: "waiting", label: "Waiting" },
  { key: "repay", label: "Awaiting repayment" },
  { key: "all", label: "All claims" },
] as const;
type Tab = (typeof TABS)[number]["key"];

export default function ExpensesPage(props: PageProps<"/expenses">) {
  return (
    <PageShell width="wide" loading="Loading expenses…">
      <PageHeader
        title="Expenses"
        subtitle="Money the Centre spent, with its receipts: waiting for approval, owed back to people, and every claim."
        actions={<LinkButton href="/expenses/new">New claim</LinkButton>}
      />
      <Content searchParams={props.searchParams} />
    </PageShell>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/expenses">["searchParams"] }) {
  const me = await requireAdmin();
  if (!MAY_HANDLE_EXPENSES.includes(me.roleCode)) return <CannotSee area="expenses" />;
  const params = await searchParams;
  const tab: Tab = TABS.some((t) => t.key === params.tab) ? (params.tab as Tab) : "waiting";
  const supabase = await createClient();
  const names = await loadExpenseNames(supabase);

  return (
    <div className="space-y-5">
      {params.done === "repaid" && (
        <Notice tone="success" floating testId="notice">
          Repayment recorded.
        </Notice>
      )}
      {params.done === "none-left" && (
        <Notice tone="success" floating testId="notice">
          Approved. Nothing else is waiting for you.
        </Notice>
      )}
      <nav aria-label="Expenses" className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <ul className="flex w-max gap-1 rounded-2xl border border-icci-line bg-white p-1 shadow-card">
          {TABS.map((t) => (
            <li key={t.key}>
              <Link
                href={t.key === "waiting" ? "/expenses" : `/expenses?tab=${t.key}`}
                aria-current={t.key === tab ? "page" : undefined}
                className={cx(
                  "flex min-h-11 items-center whitespace-nowrap rounded-xl px-3.5 text-[14px] font-semibold no-underline transition-colors duration-150",
                  t.key === tab ? "bg-icci-green-dark text-white!" : "text-icci-ink-60! hover:bg-icci-green-50 hover:text-icci-green-dark!",
                )}
              >
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {tab === "waiting" && <Waiting meId={me.id} names={names} onlyMine={params.mine === "1"} />}
      {tab === "repay" && <Repay names={names} meId={me.id} />}
      {tab === "all" && <All names={names} params={params} page={readPage(params.page)} />}
    </div>
  );
}

async function Waiting({ meId, names, onlyMine }: { meId: string; names: ExpenseNames; onlyMine: boolean }) {
  const supabase = await createClient();
  const [rows, link] = await Promise.all([loadWaiting(supabase), supabase.rpc("my_expense_link")]);
  const correctedBy = await loadCorrectedBy(supabase, rows);
  const linked = Boolean((link.data as { linked: boolean }[] | null)?.[0]?.linked);
  const mine = (e: EntryRow) =>
    mayDecide(meId, linked, e, Boolean(e.paid_by_person_id && names.me?.id === e.paid_by_person_id), e.corrects_id ? (correctedBy.get(e.corrects_id) ?? null) : null).ok;
  const forMe = rows.filter(mine).length;
  return (
    <>
      <ExpenseLinkNote quiet />
      <p className="text-[15px] text-icci-ink-60" data-testid="waiting-count">
        {rows.length === 0 ? "Nothing is waiting." : `${rows.length} waiting · ${forMe} for you to decide`}
      </p>
      {rows.length > 0 && forMe > 0 && forMe < rows.length && (
        // F4: the claims waiting on you, without hunting past the rest.
        <nav aria-label="Which claims" className="flex flex-wrap gap-2" data-testid="waiting-choice">
          <Link href="/expenses?tab=waiting&mine=1" aria-current={onlyMine ? "page" : undefined} className={choice(onlyMine)}>
            For you to decide ({forMe})
          </Link>
          <Link href="/expenses?tab=waiting" aria-current={onlyMine ? undefined : "page"} className={choice(!onlyMine)}>
            All waiting ({rows.length})
          </Link>
        </nav>
      )}
      {rows.length === 0 ? (
        <EmptyState icon={Receipt} title="Nothing is waiting">
          New claims wait here until another admin approves them.
        </EmptyState>
      ) : (
        <EntryList rows={onlyMine ? rows.filter(mine) : rows} names={names} forMe={mine} hideState="waiting" />
      )}
    </>
  );
}

/** E2: hideState drops the badge every row would repeat (the Waiting tab says it already). */
function EntryList({ rows, names, forMe, hideState }: { rows: EntryRow[]; names: ExpenseNames; forMe?: (e: EntryRow) => boolean; hideState?: EntryRow["state"] }) {
  return (
    <ul dir="auto" className="space-y-3" data-testid="claim-list">
      {rows.map((e) => {
        const label = STATE_LABEL[e.state];
        return (
          <li key={e.id}>
            <Link href={`/expenses/${e.id}`} className="list-card" data-testid="claim-row">
              <span className="flex flex-wrap items-start justify-between gap-2">
                <span className="font-semibold text-icci-green" dir="auto">
                  {e.kind === "correction" ? `Correction of ${claimNumber(e.corrects_id!)}: ` : ""}
                  {e.description}
                </span>
                <span className="text-lg font-bold tabular-nums">{formatEuro(e.amount_cents)}</span>
              </span>
              <span className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                <span className="font-mono">{claimNumber(e.id)}</span>
                <span>· {formatDate(e.receipt_date)}</span>
                <span>· {names.categoryName.get(e.category_id) ?? ""}</span>
                <span dir="auto">· {paidByText(e, names)}</span>
              </span>
              <span className="mt-2 flex flex-wrap gap-1.5">
                {e.state !== hideState && <StatusPill tone={label.tone}>{label.word}</StatusPill>}
                {e.receipt_lost_reason && <StatusPill tone="amber">No receipt</StatusPill>}
                {forMe?.(e) && (
                  <span data-testid="for-you">
                    <StatusPill tone="green">For you</StatusPill>
                  </span>
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

async function Repay({ names, meId }: { names: ExpenseNames; meId: string }) {
  const supabase = await createClient();
  const [owed, overpaid] = await Promise.all([loadClaims(supabase, { owed: true }), loadClaims(supabase, { overpaid: true })]);
  const byPerson = new Map<string, ClaimRow[]>();
  for (const c of owed.sort((a, b) => a.id - b.id)) {
    const key = c.paid_by_person_id!;
    byPerson.set(key, [...(byPerson.get(key) ?? []), c]);
  }
  // F4: the people you can pay back now come first; the ones another admin must pay follow.
  const blocked = (personId: string, claims: ClaimRow[]) => names.me?.id === personId || claims.every((c) => c.created_by === meId);
  const groups = [...byPerson.entries()].sort(
    (a, b) => Number(blocked(a[0], a[1])) - Number(blocked(b[0], b[1])) || names.personName(a[0]).localeCompare(names.personName(b[0])),
  );
  const total = owed.reduce((n, c) => n + c.owed_cents, 0);
  return (
    <>
      <p className="text-[15px] text-icci-ink-60" data-testid="owed-total">
        {groups.length === 0 ? "Nobody is waiting to be paid back." : `${formatEuro(total)} owed to ${groups.length === 1 ? "1 person" : `${groups.length} people`}`}
      </p>
      {groups.length === 0 && overpaid.length === 0 && (
        <EmptyState icon={Receipt} title="Nobody is owed">
          When a claim paid with someone&apos;s own money is approved, it waits here until they are paid back.
        </EmptyState>
      )}
      <ul className="space-y-4">
        {groups.map(([personId, claims]) => {
          const sum = claims.reduce((n, c) => n + c.owed_cents, 0);
          const name = names.personName(personId);
          return (
            <li key={personId} className="rounded-2xl border border-icci-line bg-white p-5 shadow-card" data-testid="owed-person">
              <h2 className="mb-3 flex flex-wrap items-baseline justify-between gap-2 text-lg font-bold text-icci-green-dark">
                <span dir="auto">{name}</span>
                <span className="text-base font-semibold text-icci-text">
                  {claims.length === 1 ? "1 claim" : `${claims.length} claims`}, {formatEuro(sum)}
                </span>
              </h2>
              <RepaymentForm
                personName={name}
                today={todayInDublin()}
                disabledWhy={
                  names.me?.id === personId
                    ? "This is you. Another admin records your repayment."
                    : claims.every((c) => c.created_by === meId)
                      ? "You entered these claims, so another admin records the repayment."
                      : null
                }
                claims={claims.map((c) => ({
                  id: c.id,
                  label: `${claimNumber(c.id)} · ${formatDate(c.current_receipt_date)} · ${c.description}`,
                  owed_cents: c.owed_cents,
                  enteredByMe: c.created_by === meId,
                }))}
              />
            </li>
          );
        })}
      </ul>
      {overpaid.length > 0 && <ToGetBack claims={overpaid} names={names} />}
    </>
  );
}

/**
 * Claims paid back and then corrected to less: the person was paid too much
 * (security review finding 4, migration 0053). The app only shows it; getting
 * the money back happens outside the app.
 */
function ToGetBack({ claims, names }: { claims: ClaimRow[]; names: ExpenseNames }) {
  const total = claims.reduce((n, c) => n - c.owed_cents, 0);
  return (
    <section className="mt-6 space-y-3" aria-labelledby="to-get-back" data-testid="to-get-back">
      <h2 id="to-get-back" className="text-lg font-bold text-icci-green-dark">
        Paid too much: {formatEuro(total)} to get back
      </h2>
      <p className="text-[15px] text-icci-ink-60">
        These claims were paid back, then corrected to a lower amount. The Treasurer asks for the difference back; the app does not record
        money coming in.
      </p>
      <ul className="space-y-3">
        {claims
          .sort((a, b) => a.id - b.id)
          .map((c) => (
            <li key={c.id}>
              <Link href={`/expenses/${c.id}`} className="list-card" data-testid="overpaid-row">
                <span className="flex flex-wrap items-start justify-between gap-2">
                  <span className="font-semibold text-icci-green" dir="auto">
                    {claimNumber(c.id)} · {names.personName(c.paid_by_person_id)}
                  </span>
                  <StatusPill tone="amber">{formatEuro(-c.owed_cents)} to get back</StatusPill>
                </span>
                <span className="block text-sm text-icci-ink-60" dir="auto">
                  {c.description} · paid back {formatEuro(c.repaid_cents)}, now {formatEuro(c.current_amount_cents)}
                </span>
              </Link>
            </li>
          ))}
      </ul>
    </section>
  );
}

async function All({ names, params, page }: { names: ExpenseNames; params: Record<string, string | string[] | undefined>; page: number }) {
  const one = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : "");
  const months = recentMonths();
  // F4: "any" means every month (for finding an old invoice by its words).
  const anyMonth = one("month") === "any";
  const month = anyMonth ? "any" : monthRange(one("month")) ? one("month") : months[0];
  const range = anyMonth ? null : monthRange(month)!;
  const words = one("q").trim().toLowerCase().slice(0, 80);
  const state = one("state") in STATE_LABEL ? one("state") : "";
  const category = names.categories.some((c) => c.id === one("category")) ? one("category") : "";
  const fund = names.funds.some((f) => f.id === one("fund")) ? one("fund") : "";
  const supabase = await createClient();
  // Entered in the month (Irish time): from midnight on the 1st.
  const loaded = await loadClaims(supabase, { ...(range && { month: { from: dublinMidnight(range.from), to: dublinMidnight(range.to) } }), ...(state && { states: [state] }) });
  const number = parseClaimNumber(words);
  const all = loaded.filter(
    (c) =>
      (!words || c.id === number || `${c.description} ${c.paid_to_text ?? ""} ${(c.paid_to_company_id && names.companyName.get(c.paid_to_company_id)) || ""}`.toLowerCase().includes(words)) &&
      (!category || c.current_category_id === category) &&
      (!fund || (c.current_fund_id ?? c.fund_id) === fund),
  );
  const { rows, total } = pageOf(all, page, PAGE_SIZE);
  const when = anyMonth ? "in any month" : `entered in ${monthName(month)}`;
  const filters = { tab: "all", month, ...(words && { q: one("q") }), ...(state && { state }), ...(category && { category }), ...(fund && { fund }) };
  return (
    <>
      {/* F4: find a claim by its words, number, status, category or fund; on a PC it updates by itself. */}
      <form method="get" data-folded="true" className="list-filters grid gap-3 sm:grid-cols-3" role="search" aria-label="Find claims">
        <input type="hidden" name="tab" value="all" />
        <label data-wide>
          <span className="font-semibold">Words or claim number</span>
          <input name="q" defaultValue={one("q")} dir="auto" placeholder="For example toner, ESB or EXP-0148" className={fieldClass} />
        </label>
        <label>
          <span className="font-semibold">Entered in</span>
          <select name="month" defaultValue={month} data-default={months[0]} className={fieldClass}>
            {months.map((m) => (
              <option key={m} value={m}>
                {monthName(m)}
              </option>
            ))}
            <option value="any">Any month</option>
          </select>
        </label>
        <label>
          <span className="font-semibold">Status</span>
          <select name="state" defaultValue={state} className={fieldClass}>
            <option value="">Any status</option>
            {Object.entries(STATE_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v.word}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="font-semibold">Spend category</span>
          <select name="category" defaultValue={category} className={fieldClass}>
            <option value="">Any category</option>
            {names.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="font-semibold">Fund</span>
          <select name="fund" defaultValue={fund} className={fieldClass}>
            <option value="">Any fund</option>
            {names.funds.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-3">
          <button type="submit" className="inline-flex min-h-11 items-center rounded-[10px] bg-icci-green-dark px-4 font-semibold text-white!">
            Show
          </button>
          {(words || state || category || fund || anyMonth) && (
            <Link href="/expenses?tab=all" className="inline-flex min-h-11 items-center rounded-[10px] px-3 font-semibold no-underline hover:bg-icci-green-50">
              Clear filters
            </Link>
          )}
        </div>
        <FilterFold />
      </form>
      <p className="text-[15px] text-icci-ink-60" data-testid="claim-count">
        {total === 0 ? `No claims ${when} match.` : `${total} ${total === 1 ? "claim" : "claims"} ${when}`}
      </p>
      {total > 0 && (
        <>
          <div className="list-table-wrap">
            <table className="list-table hidden md:table">
              <thead>
                <tr>
                  <th className="px-3 py-2">Claim</th>
                  <th className="px-3 py-2">What for</th>
                  <th className="px-3 py-2">Receipt date</th>
                  <th className="px-3 py-2">Paid</th>
                  <th className="px-3 py-2 text-right">Amount</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody dir="auto">
                {rows.map((c) => (
                  <tr key={c.id} data-testid="claim-row" className="border-b border-icci-panel align-top">
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-sm">
                      <Link href={`/expenses/${c.id}`}>{claimNumber(c.id)}</Link>
                    </td>
                    <td className="px-3 py-2" dir="auto">
                      <Link href={`/expenses/${c.id}`} className="font-semibold">
                        {c.description}
                      </Link>
                      <span dir="auto" className="block text-sm">{names.categoryName.get(c.current_category_id)}</span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-sm">{formatDate(c.current_receipt_date)}</td>
                    <td className="px-3 py-2 text-sm" dir="auto">
                      {PAYMENT_SHORT[c.payment]}
                      {c.paid_by_person_id && <span className="block">{names.personName(c.paid_by_person_id)}</span>}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums">{formatEuro(c.current_amount_cents)}</td>
                    <td className="px-3 py-2">
                      <span className="flex flex-wrap gap-1.5">
                        <StatusPill tone={STATE_LABEL[c.state].tone}>{STATE_LABEL[c.state].word}</StatusPill>
                        {c.correction_id && <StatusPill tone="grey">Corrected</StatusPill>}
                        {c.owed_cents > 0 && <StatusPill tone="amber">Awaiting repayment</StatusPill>}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="md:hidden">
            <EntryList rows={rows.map((c) => ({ ...c, corrects_id: null, correction_reason: null, amount_cents: c.current_amount_cents }))} names={names} />
          </div>
          {total > PAGE_SIZE && <Pagination page={page} size={PAGE_SIZE} total={total} hrefFor={(p) => `/expenses?${new URLSearchParams({ ...filters, page: String(p) })}`} />}
        </>
      )}
    </>
  );
}

/** F4: a pill that reads as chosen or not. */
function choice(on: boolean): string {
  return on
    ? "inline-flex min-h-11 items-center rounded-full border border-icci-green-dark bg-icci-green-dark px-4 font-semibold text-white! no-underline"
    : "inline-flex min-h-11 items-center rounded-full border border-icci-line bg-white px-4 font-semibold text-icci-green! no-underline hover:bg-icci-green-50";
}
