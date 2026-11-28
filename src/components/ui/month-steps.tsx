// F4 (28 Nov 2026): "← October 2026" and "December 2026 →" beside a month
// picker, like Prayer times, so the month next door is one tap away.
import Link from "next/link";
import { monthName } from "@/lib/expenses/claims";

/** months: newest first, as recentMonths() gives them. */
export function MonthSteps({ months, month, href }: { months: string[]; month: string; href: (m: string) => string }) {
  const i = months.indexOf(month);
  const older = i >= 0 ? months[i + 1] : undefined;
  const newer = i > 0 ? months[i - 1] : undefined;
  const step = "inline-flex min-h-11 items-center rounded-[10px] px-3 font-semibold no-underline hover:bg-icci-green-50";
  return (
    <span className="flex flex-wrap gap-1" data-testid="month-steps">
      {older && (
        <Link href={href(older)} className={step}>
          ← {monthName(older)}
        </Link>
      )}
      {newer && (
        <Link href={href(newer)} className={step}>
          {monthName(newer)} →
        </Link>
      )}
    </span>
  );
}
