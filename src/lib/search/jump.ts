// D8: a typed label number (123, ICCI-000123) or place code (PL-0007)
// opens that label straight away, from the search box as from a scan.
import { labelPath, parseLabelNumber } from "@/lib/items/rules";
import { parsePlaceCode, placeCode, placePath } from "@/lib/places/rules";

/**
 * F4: a ticket number (T-0086) or a claim number (EXP-0148). Only offered by
 * the server, for a role whose menu has tickets or expenses; the page itself
 * checks again. A plain number is never taken for one (it may be a label).
 */
export function codeJumpFor(raw: string, may: { tickets: boolean; claims: boolean }): { href: string; text: string } | null {
  const s = raw.trim();
  const ticket = s.match(/^T-?0*(\d{1,7})$/i);
  if (ticket && may.tickets) return { href: `/tickets/${Number(ticket[1])}`, text: `Open ticket T-${ticket[1].padStart(4, "0")}` };
  const claim = s.match(/^EXP-?0*(\d{1,7})$/i);
  if (claim && may.claims) return { href: `/expenses/${Number(claim[1])}`, text: `Open claim EXP-${claim[1].padStart(4, "0")}` };
  return null;
}

export function jumpFor(raw: string): { href: string; text: string } | null {
  const serial = parseLabelNumber(raw);
  if (serial) return { href: labelPath(serial), text: `Open label ${serial}` };
  const place = parsePlaceCode(raw);
  if (place) return { href: placePath(place), text: `Open place ${placeCode(place)}` };
  return null;
}
