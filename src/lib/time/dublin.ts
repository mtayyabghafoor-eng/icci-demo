// F0 (28 Nov 2026): days and months in Irish time. In summer Ireland is an
// hour ahead of UTC, so "from midnight on the 1st" is 23:00 UTC the day
// before. Counting in UTC put a claim entered just after midnight on the 1st
// into the previous month.

/** "+01:00" in Irish summer time, "+00:00" in winter, for that calendar day. */
export function dublinOffset(day: string): string {
  // Noon that day: the clocks change at 01:00 UTC on a Sunday, so noon has
  // the offset of the whole day except on those two Sundays, where noon
  // already has the new one (good enough for a day's start: nothing is
  // entered between 01:00 and 02:00 on those mornings that matters here).
  const at = new Date(`${day}T12:00:00Z`);
  const name = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Dublin", timeZoneName: "longOffset" })
    .formatToParts(at)
    .find((p) => p.type === "timeZoneName")?.value;
  const m = name?.match(/GMT([+-]\d{2}):(\d{2})/);
  return m ? `${m[1]}:${m[2]}` : "+00:00";
}

/** Midnight at the start of that day in Irish time, as a timestamp the database understands. */
export function dublinMidnight(day: string): string {
  return `${day}T00:00:00${dublinOffset(day)}`;
}

/** Today's date in Irish time, "2026-11-28". */
export function dublinToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Dublin", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** The Irish calendar date of a moment, "2026-11-28". */
export function dublinDay(at: string | Date): string {
  return dublinToday(typeof at === "string" ? new Date(at) : at);
}

/** Whole calendar days from one Irish date to another (0 = the same day). */
export function daysBetween(fromDay: string, toDay: string): number {
  return Math.round((Date.parse(`${toDay}T12:00:00Z`) - Date.parse(`${fromDay}T12:00:00Z`)) / 86_400_000);
}
