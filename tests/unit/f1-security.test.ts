// Round F1 (28 Nov 2026): the uptime watcher's address needs no sign-in (and
// nothing under it does); a sign-out forgets the scan modes.
import { describe, expect, it } from "vitest";
import { decideRoute, HEALTH_PATH, SIGN_OUT_FORGETS } from "@/lib/auth/rules";
import { ROOM_COOKIE } from "@/lib/places/room-register";
import { SCANNING_COOKIE } from "@/lib/stocktake/rules";

describe("the health check address", () => {
  const base = { search: "", aal: null, lastActive: undefined, now: Date.now() } as const;
  it("is open, but only exactly that address", () => {
    expect(decideRoute({ ...base, pathname: HEALTH_PATH })).toEqual({ kind: "allow" });
    expect(decideRoute({ ...base, pathname: `${HEALTH_PATH}/more` })).toMatchObject({ kind: "redirect" });
    expect(decideRoute({ ...base, pathname: "/api" })).toMatchObject({ kind: "redirect" });
  });
});

describe("a sign-out", () => {
  it("forgets the stocktake scanning mode and the room-register mode", () => {
    expect(SIGN_OUT_FORGETS).toContain(SCANNING_COOKIE);
    expect(SIGN_OUT_FORGETS).toContain(ROOM_COOKIE);
  });
});
