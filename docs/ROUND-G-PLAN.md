# Round G plan (30 November 2026)

What this covers:

- the outside workflow and bug review of 30 Nov 2026;
- the health page fault found when the demo was updated the same day;
- the Round F items that were left unbuilt.

Claude checked the review's main claims against the code. Items marked
**(check)** were not proven yet. Each one gets a failing test first. If the
test shows it is not a real fault, it is dropped and listed at the end.

Owner, 30 Nov 2026: one complete plan, fix everything, then a review, then
test everything.

## Choices for the owner (recommended first)

1. **In-app camera on iPhones.** This changes the Round F choice "No in-app
   iPhone scanner for now".
   - **A (recommended):** add one small add-on, `barcode-detector`. It reads
     QR codes and book barcodes on the phone itself and sends nothing
     anywhere.
   - **B:** no add-on. iPhones keep using Apple's Camera app, and book
     barcodes stay typed by hand on iPhones.
2. **Expense claims that need two approvers can get stuck.**
   - **A (recommended):** two different admins who were not involved must
     still approve. In addition:
     - the person who entered a claim may withdraw it, with a reason, even
       after the first approval;
     - any admin who did not enter the claim may reject it, with a reason,
       including the first approver.
   - **B:** keep the rule as it is.
3. **A lost phone can stay signed in for up to an hour after a reset.**
   - **A (recommended):** shorten the sign-in pass from 60 minutes to 10.
     Phones renew it quietly in the background.
   - **B:** check with the sign-in service on every page. The cut-off is
     instant, but every page is slower.
   - **C:** leave it as it is.
4. **Health page.**
   - **A (recommended):** add a tiny database question that only answers
     "I'm here".
   - **B:** use the master key.
   - **C:** check sign-in only.

## G1 — Sign-in and security

1. **Temporary passwords.** Giving one ends every open sign-in of that
   account. The status badge updates at once.
2. **New passwords.** Choosing a new password signs out every other device.
3. **Lost-phone window.** Close it as chosen in choice 3.
4. **Idle sign-out.** It also forgets the private register-search and
   scan-mode cookies, as a normal sign-out does.
5. **User guide.** It moves out of the public folder, so only signed-in
   admins can open it. A test proves the Library Operator and signed-out
   visitors cannot. It is made smaller as far as possible without the
   owner's sign-in.
6. **Sign-in page:**
   - a wrong password keeps the email address;
   - a pasted code like "123-456" works;
   - the code sends itself at 6 digits (Round F leftover);
   - "Show" password on the new-password form.

## G2 — Phone camera and photos

1. **Camera on every phone.** Every iPhone, iPad and Android phone gets the
   in-app camera, as chosen in choice 1. It works in Scan, Stocktake,
   Register a room, Lend and Return a book, and Add a book (ISBN).
2. **Camera start.** The camera view is shown before the video starts, so it
   no longer freezes on a blank box.
3. **When reading fails.** The code reader is checked before the camera
   opens, and a failure gives a plain message instead of a stuck camera.
   Tapping "Start" twice opens the camera only once.
4. **Shrinking photos.** Item and receipt photos finish being read before the
   picker is cleared. Memory is freed after each photo.
5. **iPhone `.heic` photos.** These are no longer invited on receipts, so an
   iPhone sends a normal JPEG instead.
6. **Documents and policy sign-off.** These get the same shrinking photo box,
   so 12 MB phone photos are accepted. PDFs work as before.
7. **Register a room.** Scanning a label fills the label box in place. The
   name and photo typed first are kept.
8. **Printed labels.** The label page warns when labels are printed from a
   copy that phones cannot reach (localhost).

## G3 — Expenses and Finance

1. **Stuck claims.** Two-approver claims and corrections can no longer get
   stuck (choice 2). Database tests come first.
2. **"Enter again" with "Receipt lost".** Ticking "Receipt lost" also
   switches off "Keep the receipt file", so saving works.
3. **PDF receipt beside Approve:**
   - it sizes itself to its column, not the screen;
   - one page at a time in a narrow column;
   - no jump down the page;
   - keys work only when the reader is in use.
4. **Finance search:**
   - "148" finds claim EXP-0148;
   - supplier names from Companies find their claims;
   - amounts shown after corrections.
5. **Board report.** "Above €500" and "No receipt" use corrected amounts.
6. **Monthly export:**
   - repayments count and amount agree;
   - corrections made in the same second are put in order one way only;
   - the duplicate-receipt check compares file contents. **(check)**
7. **Home counter.** "Expenses for you to approve" leaves out corrections of
   claims you entered, as the Expenses page does.
8. **Small things:**
   - "← Back" returns to the tab or search you came from;
   - the "To repay" icon lights up on the phone bar;
   - the receipts pack prints without a blank second page. **(check)**

## G4 — Registers, reminders and the health page

1. **Year filter.** Funerals, Shahada and Nikah filter by year again (the
   typo).
2. **Reminders:**
   - a reminder whose email never went out is sent again next time;
   - retry-only days show their email results;
   - the manual button shows "failed" when emails failed.
3. **Health page.** It says "ok" on the online demo again (choice 4).

## G5 — Rota and everyday forms

1. **Phone rota:**
   - another week opens on Monday;
   - after filling a slot you stay on that day.
2. **Garda vetting.** Expired vetting shows as "Expired", not "Applied for".
3. **Prayer times.** Changing them after publishing marks the slots as
   changed. **(check)**
4. **Scan-mode banner.** "Stop" ends scan mode and keeps you on your page.
5. **Ticket notes.** The note form and its photo clear after each note.
6. **Weekly count.** The shelf form clears after saving, even for the same
   shelf twice.
7. **Saving:**
   - "Are you sure?" sheets grey out their button while saving;
   - three-button sheets sit neatly on a tablet;
   - slow-Wi-Fi double taps send only once. **(check)**
8. **Library.** "Move the due date" shows one clear set of buttons.
   **(check)**
9. **Phone small things** **(check)**:
   - filter pills update on Service Registers;
   - keypad "Next" on Weekly count scrolls the box into view.
10. **Printing.** The wide Rota and Sign-off Grid print landscape on an
    iPhone too, where possible. **(check)**

## G6 — Round F leftovers

1. **Library.** "Lend another book to …" after lending a book.
2. **Book reader:**
   - a page-jump box;
   - far-away pages released from phone memory.
3. **Counting in the database.** The monthly export and policy counts read
   only the months they need.

## How the work is done and checked

- **New migrations.** Every database change is a new numbered migration,
  from 0063 on. No migration already applied is edited.
- **Tests first.** Permissions, approvals, stock arithmetic and sign-in each
  get a test before the fix.
- **Commits.** One commit per group (G1 to G6) after its own tests pass.
- **Your files.** The film and guide files that aren't saved to git yet are
  not touched and not committed.
- **Review.** When all six groups are done, an independent review of every
  change is run, and anything it finds is fixed. A short brief is also
  written for the owner's own reviewer.
- **Testing.** The full run, done the usual way:
  - empty the test database;
  - run all tests, the speed check and screenshots;
  - empty the test database again.

  Every fault is fixed until the run passes.
- **Finish.** `docs/PROGRESS.md` is updated. Changed screens are saved in
  `docs/screens/`.
- **Online demo.** Nothing goes online (GitHub or ICCI Staging) until the
  owner says so.

## Dropped after checking

- **Duplicate receipts by contents (G3.6).** The same amount on the same
  date already warns. Comparing file contents needs a stored fingerprint
  of every receipt: a new feature, left for later if wanted.
- **Double taps on hand-sent forms (G5.7).** Those forms already grey out
  their Save button as sending starts. Only the "Are you sure?" button was
  left active; that is fixed.

## How it went

All six groups were built, tested and committed (G1 to G6), then
reviewed. The independent review found 9 problems, all fixed. The brief
for the owner's reviewer is `docs/ROUND-G-REVIEW-BRIEF.md`.
