// Round F0 (28 Nov 2026): Irish dates, and which server answers keep a form as typed.
import { describe, expect, it } from "vitest";
import { asksAgain } from "@/components/ui/keep-form";
import { daysBetween, dublinDay, dublinMidnight, dublinOffset } from "@/lib/time/dublin";

describe("Irish time", () => {
  it("is an hour ahead of UTC in summer and level in winter", () => {
    expect(dublinOffset("2026-07-01")).toBe("+01:00");
    expect(dublinOffset("2026-12-01")).toBe("+00:00");
  });

  it("starts a summer month at 23:00 UTC the day before", () => {
    expect(dublinMidnight("2026-08-01")).toBe("2026-08-01T00:00:00+01:00");
    expect(new Date(dublinMidnight("2026-08-01")).toISOString()).toBe("2026-07-31T23:00:00.000Z");
    expect(new Date(dublinMidnight("2026-11-01")).toISOString()).toBe("2026-11-01T00:00:00.000Z");
  });

  it("puts 00:30 on the 1st of August (Irish time) in August, not July", () => {
    expect(dublinDay("2026-07-31T23:30:00Z")).toBe("2026-08-01");
  });

  it("counts calendar days, not 24-hour stretches", () => {
    // Counted on Monday at 4 pm; it is Tuesday at 10 am: that was yesterday.
    expect(daysBetween(dublinDay("2026-11-23T16:00:00Z"), dublinDay("2026-11-24T10:00:00Z"))).toBe(1);
    expect(daysBetween(dublinDay("2026-11-24T08:00:00Z"), dublinDay("2026-11-24T20:00:00Z"))).toBe(0);
    // Across the clocks going back (25 Oct 2026).
    expect(daysBetween("2026-10-24", "2026-10-26")).toBe(2);
  });
});

describe("a form keeps what was typed", () => {
  it("when the server says no, warns, or asks about a same name", () => {
    expect(asksAgain({ error: "Please give a date." })).toBe(true);
    expect(asksAgain({ error: null, warning: "This may already be entered." })).toBe(true);
    expect(asksAgain({ error: null, sameName: [{ id: "x" }] })).toBe(true);
  });

  it("but is emptied after a success", () => {
    expect(asksAgain({ error: null })).toBe(false);
    expect(asksAgain({ error: null, sameName: [] })).toBe(false);
    expect(asksAgain(null)).toBe(false);
  });
});
