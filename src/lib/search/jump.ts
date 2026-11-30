// D8: a typed label number (123, ICCI-000123) or place code (PL-0007)
// opens that label straight away, from the search box as from a scan.
import { labelPath, parseLabelNumber } from "@/lib/items/rules";
import { parsePlaceCode, placeCode, placePath } from "@/lib/places/rules";
import { mayScan, menuFor } from "@/lib/ui/menu";

/**
 * F4: a ticket number (T-0086) or a claim number (EXP-0148). Only offered by
 * the server, for a role whose menu has tickets or expenses; the page itself
 * checks again. A plain number is never taken for one (it may be a label).
 */
export function codeJumpFor(
  raw: string,
  may: { tickets: boolean; claims: boolean; /** G3: may open labels; if not, a plain number is a claim number. */ labels?: boolean },
): { href: string; text: string } | null {
  const s = raw.trim();
  // G3: Finance cannot open labels, and its box asks for "a claim number":
  // there a plain number (148) is that claim (EXP-0148).
  const plain = s.match(/^0*(\d{1,7})$/);
  if (plain && Number(plain[1]) > 0 && may.claims && may.labels === false) return { href: `/expenses/${Number(plain[1])}`, text: `Open claim EXP-${plain[1].padStart(4, "0")}` };
  const ticket = s.match(/^T-?0*(\d{1,7})$/i);
  if (ticket && may.tickets) return { href: `/tickets/${Number(ticket[1])}`, text: `Open ticket T-${ticket[1].padStart(4, "0")}` };
  const claim = s.match(/^EXP-?0*(\d{1,7})$/i);
  if (claim && may.claims) return { href: `/expenses/${Number(claim[1])}`, text: `Open claim EXP-${claim[1].padStart(4, "0")}` };
  return null;
}

/** What this role's search box may open straight away (G3: not for Finance, who opens neither). */
export type JumpRights = { labels: boolean; places: boolean };

/** G3: what this role's search box may open straight away from a typed code. */
export function jumpRightsFor(roleCode: string): JumpRights {
  return { labels: mayScan(roleCode), places: menuFor(roleCode).some((g) => g.links.some((l) => l.href === "/places")) };
}

export function jumpFor(raw: string, may: JumpRights = { labels: true, places: true }): { href: string; text: string } | null {
  const serial = may.labels ? parseLabelNumber(raw) : null;
  if (serial) return { href: labelPath(serial), text: `Open label ${serial}` };
  const place = may.places ? parsePlaceCode(raw) : null;
  if (place) return { href: placePath(place), text: `Open place ${placeCode(place)}` };
  return null;
}
