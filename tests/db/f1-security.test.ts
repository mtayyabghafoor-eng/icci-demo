// Round F1 (migration 0061): ending every open sign-in of an account (lost
// phone, switched off) is for a Super Admin only, never on their own
// account, and never for a signed-out visitor.
import { describe, expect, it } from "vitest";
import { SEED_ADMINS, seedAdmin } from "../../scripts/seed-data.mts";
import { asRole, masterKeyClient, signedOutClient, userIdOf } from "./clients";

/** A switched-off seed account's id (it has no test session of its own). */
async function switchedOffId(): Promise<string> {
  const email = SEED_ADMINS.find((a) => !a.active)!.email;
  const { data, error } = await masterKeyClient().auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  return data.users.find((u) => u.email === email)!.id;
}

describe("ending an account's open sign-ins", () => {
  it("a signed-out visitor cannot even ask", async () => {
    const { error } = await signedOutClient().rpc("end_sessions_of", { p_account: userIdOf(seedAdmin("finance").email) });
    expect(error?.message ?? "").toMatch(/permission denied/i);
  });

  it("is refused for every role except the Super Admin", async () => {
    for (const role of ["centre_admin", "finance", "library_operator"]) {
      const { error } = await (await asRole(role)).rpc("end_sessions_of", { p_account: await switchedOffId() });
      expect(error?.message ?? "", role).toMatch(/not allowed|permission denied/i);
    }
  });

  it("a Super Admin cannot end their own", async () => {
    const me = seedAdmin("super_admin");
    const { error } = await (await asRole("super_admin")).rpc("end_sessions_of", { p_account: userIdOf(me.email) });
    expect(error?.message ?? "").toMatch(/own account/i);
  });

  it("a Super Admin ends another account's (a switched-off one here, so no other test is disturbed)", async () => {
    const { data, error } = await (await asRole("super_admin")).rpc("end_sessions_of", { p_account: await switchedOffId() });
    expect(error).toBeNull();
    expect(typeof data).toBe("number");
  });
});

// G4 (migration 0065): the health page's one question. A signed-out caller
// (the uptime watcher) gets "yes" and nothing else; it reads no table.
describe("the health check's question", () => {
  it("answers yes to anyone, and the security check still finds nothing", async () => {
    const { data, error } = await signedOutClient().rpc("health_ping");
    expect(error).toBeNull();
    expect(data).toBe(true);
    const problems = await masterKeyClient().rpc("security_problems");
    expect(problems.error).toBeNull();
    expect(problems.data).toEqual([]);
  });
});
