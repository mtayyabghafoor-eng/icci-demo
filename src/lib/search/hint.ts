// D8: the grey hint in the search box, naming what this role can find.
// Kept apart from the search itself so the top bar (a client part) can use it.
export function searchHint(roleCode: string): string {
  if (roleCode === "library_operator") return "Search books, or a label number";
  // F4: Finance searches expense claims only.
  if (roleCode === "finance") return "Search claims, or a claim number";
  return "Search items, people, tickets, claims…";
}
