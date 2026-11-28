# Round F plan (28 November 2026)

One plan merging four outside reviews of the site (two design and
ease-of-use reviews, a full-system audit, a second SEO and readiness audit)
with Claude's own review and the owner's two concerns about wording and
type. Every finding was checked against the code before it went in; the
overstated ones were left out (listed at the end). Owner, 28 Nov 2026: "Go
from F0 to F6 and do all the tasks until the very end with the recommended
choices, I will review everything in the morning."

## Owner's choices (all the recommended ones)

1. Order F0 to F6, as below.
2. Audit log: plain English, with a folded "Technical details" on each entry.
3. Finance gets a search box, limited to expense claims.
4. Approving claims: "Yes, approve" and "Yes, approve and open the next one".
5. Phone rota: one day at a time, with "Show all 7 days".
6. Service registers stay out of the top search box completely.
7. Switching an account off asks "Are you sure?".
8. Page titles stay in Title Case (owner's rule of 15 Nov 2026); everything
   else in sentence case. One review suggested sentence case everywhere;
   not taken, because it would undo the owner's decision.
9. No in-app iPhone camera scanner for now (it needs a new add-on; the
   iPhone's own Camera app already opens labels).

For the owner, outside the code: ask ICCI's data protection person how
long funeral, Shahada and Nikah entries are kept and how an erasure request
is handled. Nothing is built for that until he says (it touches the "no
hard deletes" rule).

## Slices

- **F0, everyday bugs.** Forms keep what was typed after an error; one tap
  sends once; switch-off and register cancel ask once more; receipt
  previews; Irish months and calendar days; the keypad's Next on the weekly
  count; print margins; phone filter pills; search colour, words and stale
  lists; register details (number in the message, tap to call, name links,
  "No entries match").
- **F1, security and monitoring.** The Library sign-in check answers the
  server only (migration 0061); a two-factor reset or switch-off ends every
  open sign-in; sign-out forgets scan modes, register search words, kept
  pages and remembered lists; Back after sign-out fetches the page afresh;
  a health check address for the uptime watcher; error pages and the
  reminders timer write problems to the log, and the timer reports failed
  emails; register searches keep names out of the web address; the idle
  warning has "Stay signed in" and counts the last minute in seconds.
- **F2, wording.** docs/WORDS.md applied: menu names, page titles, one rule
  for capital letters, British spelling; the audit log in plain English
  (areas, names instead of codes, register entries by number only).
- **F3, type.** Six text sizes and three weights instead of 28 sizes and
  nearly everything bold; menu captions at least 14 px; page titles a
  little larger; Arabic shown in a font made for it.
- **F4, consistency and finding things.** The main button top right on the
  newer pages; switched-off accounts folded away; filters that apply by
  themselves on the remaining "Show" screens; search finds tickets and
  claims (T-0086, EXP-0148) and Finance gets a box; Expenses filters,
  "For you to decide", a claim link on repayment rows, "approve and open
  the next one", PDF receipts beside Approve; names on detail pages are
  links; a hint when there is more below in the sidebar.
- **F5, phone and desk comfort.** Phone rota one day at a time; the weekly
  count grouped by shelf; library desk tabs not repeated beside the
  Library Operator's sidebar; "Lend another book to …"; a banner while
  scan mode is on; the book reader's full screen on an iPhone, a page-jump
  box and readable full-screen buttons; a "show password" eye; the
  two-factor code sends itself at 6 digits.
- **F6, speed, PDFs and the guide.** The monthly export and policy counts
  no longer read every year's rows; missing database indexes; scanned PDFs
  checked; the book reader lighter on phone memory; the user guide smaller,
  for signed-in admins only, then rebuilt last.

## Left out, and why

- "A Library Operator is hijacked into a stocktake": the database hides
  stocktakes from that role, so nothing happens to them. Clearing the
  cookies at sign-out (F1) closes what is left.
- "Reads a cookie at every pixel of mouse movement": a tiny cost; tidied
  in F1 anyway.
- Scaling warnings for 10,000-row tables: true in principle, years away at
  the Centre's size; only the monthly export and policy counts are done.
- The scores in the reviews (9.1/10, 73/100): not measurements.
