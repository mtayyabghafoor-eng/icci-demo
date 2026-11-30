# Round G: a brief for the reviewer (30 November 2026)

**What this is:** the fixes for the outside workflow and bug review of
30 Nov 2026, plus the health page fault found online the same day. The
plan is in `docs/ROUND-G-PLAN.md`.

**Where to look:** the code is on `main`, commits `5c7c9107` to
`fb71ebe8`. To see every change:

    git diff 4e2e9a9b..fb71ebe8

**What is not online yet:** nothing has been pushed to GitHub or applied
to ICCI Staging.

## The owner's choices (all four recommended options)

1. **In-app camera on every phone.** This uses one new add-on,
   `barcode-detector` 3.2.5. It reads codes on the phone itself. Its
   engine file is served by this site from
   `public/vendor/zxing_reader-3.1.8.wasm`, never fetched from a CDN.
   - The site's security rules now allow WebAssembly
     (`'wasm-unsafe-eval'`).
   - A unit test checks that the served engine file is byte-for-byte the
     installed one.
2. **Two-approver expense claims can no longer get stuck.** Whoever
   entered a claim may withdraw it until it is fully approved, and the
   first approver may reject it. Approving still needs two uninvolved
   admins.
3. **The sign-in pass lasts 10 minutes, not 60** (local
   `supabase/config.toml`). The cloud projects' "Access token expiry"
   must be set to 600 when Round G goes online.
4. **The health page asks `public.health_ping()`.** This new database
   question only answers "yes" and reads nothing.

## Database changes (migrations)

| Migration | What it does |
|---|---|
| 0063 | Expense decisions (choice 2); the Home counter leaves out corrections of claims you entered; Board report amounts after corrections |
| 0064 | A new append-only table, `reminder_run_recipients`. A run that was never recorded is sent again the next day. An admin switched off mid-run no longer blocks the record. |
| 0065 | `health_ping()`, added to the allow-list in `security_problems()` |
| 0066 | `rota_warnings`: expired vs applied vetting. `rota_changes_since`: a prayer time moved after publishing counts as a change. |
| 0067 | `policy_signoff_counts()` |

## Worth a careful look

- **Ending other sign-ins.** A temporary password ends every sign-in of
  that account (`end_sessions_of`). Choosing a new password ends the
  other devices (`signOut({ scope: "others" })`).
  - Files: `src/app/(app)/accounts/actions.ts`,
    `src/app/sign-in/actions.ts`.
- **The user guide is admin-only.** It moved from `public/help/` to
  `private/help/`. It is served by `src/app/(app)/help/guide/route.ts`,
  streamed, to Super Admin, Centre Admin and Finance only. Its build
  includes the file through `outputFileTracingIncludes`.
  - Please confirm on ICCI Staging that the guide opens, and that a
    Library Operator is refused.
- **The camera code** in `src/components/shell/camera-scanner.tsx`:
  - the reader is chosen first, and the camera opened only after that;
  - the camera view is shown before the video starts;
  - a double tap opens the camera once;
  - a camera that opens after the page was left is switched off.
- **The narrowed monthly export** (`src/app/(app)/expenses/export/data.ts`).
  `tests/db/g6-export-narrowed.test.ts` proves it builds the same file as
  reading every row.
- **The code sends itself at 6 digits** (`src/app/sign-in/ui.tsx`). The
  browser tests now type the code without pressing the button.

## Items checked and dropped

- **Duplicate receipts by file contents.** A warning already appears when
  a claim has the same amount on the same date. Comparing the files
  themselves would mean storing a fingerprint of every receipt, which is
  a new feature rather than a bug fix. Left for a later round, if wanted.
- **Double taps on hand-sent forms.** Those forms already grey out their
  Save button as soon as sending starts. Only the "Are you sure?" button
  stayed active while saving; that is fixed for every form that uses the
  shared keep-form helper.

## The independent review

An independent code review of every change found 9 problems: 2 important
and 7 minor. All nine are fixed in `fb71ebe8`:

- the guide is now streamed (the web host limits one answer to about
  4.5 MB);
- the camera is switched off if the page was left while it opened;
- Finance's Expenses icon lights up on a claim's page again;
- a photo cannot be sent before it is made smaller;
- receipt files are picked one at a time while they are prepared;
- the same code can send itself again after a digit is retyped;
- Finance's search never offers claim EXP-0000;
- the policy counts show an error instead of 0 / 0 if they fail;
- tablets keep the two-page book view.
