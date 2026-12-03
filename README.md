# PAYEW: Program & Allotment Yearly Execution Watch

**DA-CAR Field Operations Division: Program, Budget & Activity Tracking System**

*Payew* is the Ifugao word for the Cordillera rice terraces. The system tracks each FOD
program (AMIA, APA, HVC, RICE, CORN) step by step, the way the terraces are built, and follows
the money level by level: **allotment → obligation → disbursement → balance → savings**.

> Tagline: *Every peso, every step, tracked.*

## Stack

| Layer    | Tech                                                                                                                                         |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend | Vite, React 19, TypeScript (strict), React Router 7, TanStack Query, Tailwind CSS 4 + shadcn-style components (Radix), React Hook Form + Zod |
| Backend  | Supabase (Postgres, Auth, RLS, Realtime, Edge Functions, pg_cron)                                                                            |
| Sheets   | Own Excel-like grid and formula engine, `@formulajs/formulajs` (MIT) for Excel functions, ExcelJS (MIT) and SheetJS for .xlsx in and out    |
| Files    | Cloudflare R2 via presigned URLs from an Edge Function (attachments); Files and Links keeps Google Drive links until storage is available |
| Hosting  | Vercel (a Cloudflare Workers build also runs on each push)                                                                                  |

## Build status

| Phase | Scope                                                                                                                                                                                | Status  |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| 1     | Scaffold, schema foundation, RLS, auth, role routing, app shell, notification bell, global search shell                                                                              | ✅      |
| 2     | Settings (programs, fiscal years, master lists, system config, data export) and Users Management (create, edit, reset password, deactivate, force logout)                            | ✅      |
| 3     | R2 file storage (presigned URLs), reusable attachments panel, Document Repository (versions, Trash, preview)                                                                         | ✅      |
| 4     | Beneficiaries registry (shared, fuzzy duplicate check, Excel import/export, map) + reusable cascading location dropdowns                                                             | ✅      |
| 5     | Activities (table/board, create/edit, detail with workflow, checklist, beneficiaries, attachments, history) + workflow engine (default + per-program templates)                      | ✅      |
| 6     | Comments (threads, @mentions, visibility), notes, directives & "Send Overdue Notice", notification system (assignments, preferences, daily pg_cron reminders and 3-level escalation) | ✅      |
| 6B | **Addendum B:** Suppliers master list & profile (PhilGEPS/permit expiry, bank details admin-only, ratings, Excel import/export), procurement packages per activity with their own parallel package workflow, award/re-award/split/merge/cancel, obligation-before-delivery ordering, derived activity progress, Packages tab (table/board/timeline) | ✅ |
| 7     | Finance: Excel-like WFP/PPMP/APP sheets (paste from Excel, import/export, submit/approve), allotments, package-based Financial Tracker (many ORS, partial deliveries, staged DVs linked to ORS), warn/block validations with flags, payables with aging, procurement savings, registers, daily delivery/payment reminders | ✅ |
| 8     | Approvals (cancellation, extension, stage skip, workflow change, supplier re-award, contract variation, obligation-order exception, realignment) with auto-apply and admin→superadmin routing; progress updates (physical %, financial snapshot); issues & risks; monitoring reminders | ✅ |
| 9     | Dashboard: KPI cards with RAG thresholds, cumulative obligation/disbursement vs allotment, by expense class, activity & package status, Needs attention, overdue activities/packages with "Send Overdue Notice", pending deliveries, packages by stage, spending by supplier/category, procurement savings, obligated-but-undelivered / delivered-but-unpaid, obligation aging, compliance scorecard | ✅ |
| 10    | My Tasks inbox (stages, checklist tasks, directives, approvals, issues), Calendar (month/agenda; activity, stage, package solicitation/award/delivery/payment, directive and issue dates; package events by category with show/hide), Reports (BUR with activity → package → supplier drill-down, accomplishment, procurement status, supplier performance, supplier awards & payments, savings, payables, beneficiaries, compliance) with Excel export and print | ✅ |
| 11    | Announcements (all programs or one program, scheduled/expiring, pinned, read tracking, notifications), Audit Log viewer with field-level diffs, central Trash (restore anything soft-deleted, unarchive programs, reopen fiscal years), Profile (details, photo, recent activity), User Guide (tutorials incl. multiple suppliers/packages, FAQ, glossary) | ✅ |
| D     | **Addendum D:** finance as Excel-like sheets. The **WFP workbook** (WFP, Savings and Allotments tabs, formulas between tabs, one Save, merge on concurrent saves) is the working file; the **PPMP, APP, ORS and DV** are view-only cards and documents built from it. WFP rows become **Activities (Physical)** with monthly targets and accomplishments. DA-styled .xlsx export, upload only in the template's columns, hide/unhide, outline, dashboard cards from cells, default WFP dashboard, **Files and Links** with QR codes | ✅ |
| 12    | Seed scenarios (B7, incl. staged payments, announcements), roll-up and hardening tests, production reference data, PSGC location import, first-superadmin bootstrap, post-deploy checklist, CI, Vercel security headers, deployment guide | ✅ |

Spec addenda live in [docs/spec/](docs/spec/). Addendum D ([finance sheets](docs/spec/addendum-d-finance-sheets.md)) replaces the record-based finance of Phase 7 for day-to-day work; the Phase 7 tables and RPCs remain and feed the reports marked *Package records*.

## Folder structure

```
.
├── docs/ERD.md                     # Full-system ERD (built + planned)
├── supabase/
│   ├── config.toml                 # Sign-ups disabled, password policy, redirect URLs
│   ├── migrations/                 # One migration set per phase
│   │   ├── …0100_foundation_tables.sql
│   │   ├── …0200_auth_helpers.sql  # is_superadmin(), user_program_ids(), is_program_admin(), RPCs
│   │   ├── …0300_audit_notifications.sql
│   │   └── …0400_rls.sql
│   ├── functions/
│   │   ├── _shared/                # CORS, caller resolution, service/anon clients
│   │   ├── admin-users/            # create account, reset password (Auth admin API)
│   │   └── files/                  # R2 presigned upload/download, confirm, cancel
│   ├── seed.sql                    # DEV ONLY: programs, master lists, users
│   ├── seeds/                      # DEV ONLY per-module seeds (idempotent; also pasteable in SQL Editor)
│   └── scripts/wipe_dev.sql        # DEV ONLY: remove all PAYEW objects from a project
├── tests/db/                       # PGlite harness: migrations, seed + RLS tests (no Docker needed)
└── src/
    ├── app/                        # App providers + router
    ├── components/
    │   ├── ui/                     # shadcn-style primitives
    │   ├── layout/                 # AppShell, Sidebar, top bar, filters, nav-config
    │   └── common/                 # EmptyState, ErrorState, Logo, FormField…
    ├── features/
    │   ├── auth/                   # AuthProvider, guards, login/forgot/reset/change password
    │   ├── workspace/              # Global fiscal-year + program filter
    │   ├── notifications/          # Bell, realtime, notifications page
    │   ├── search/                 # Ctrl/Cmd+K palette
    │   ├── dashboard/
    │   └── {settings,users,activities,finance,beneficiaries,calendar,comments,notes,
    │        approvals,reports,repository,docs}/   ← added phase by phase
    ├── lib/                        # supabase client, env, format (₱, MMM dd, yyyy, Asia/Manila)
    ├── pages/                      # 403 / 404
    └── types/database.ts           # Supabase types (regenerate: npm run db:types)
```

## Getting started (local)

Requirements: Node 20+, and Docker Desktop for the local Supabase stack.

```bash
npm install
cp .env.example .env.local            # then fill in the values printed by `supabase start`
npx supabase start                    # starts Postgres/Auth/Realtime locally
npx supabase db reset                 # migrations + reference.sql + seed.sql + seeds/*.sql
npm run db:types                      # optional: regenerate src/types/database.ts
npm run dev                           # http://localhost:5173
```

### Seeded accounts (dev only), password `Payew@2026`

| Role                        | Email                                                                                        |
| --------------------------- | -------------------------------------------------------------------------------------------- |
| Superadmin                  | `superadmin@payew.local`                                                                   |
| Program admins              | `amia.admin@`, `apa.admin@`, `hvc.admin@`, `rice.admin@`, `corn.admin@payew.local` |
| Program staff               | `<code>.staff1@payew.local`, `<code>.staff2@payew.local`                                 |
| Forced password change demo | `amia.staff2@payew.local`                                                                  |

## Scripts

| Script                                        | Purpose                                                                                                         |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `npm run dev` / `build` / `preview`     | Vite                                                                                                            |
| `npm run lint` / `typecheck` / `format` | Quality                                                                                                         |
| `npm test`                                  | Unit tests + database tests                                                                                     |
| `npm run db:check`                          | Runs every migration + seed in**PGlite** (in-process Postgres) and the RLS test suite, no Docker required |
| `npm run db:types`                          | Regenerate Supabase TypeScript types from the local DB                                                          |

## Security model (Phase 1)

- **Roles** live on `profiles.role`; **program scope** lives in `program_memberships` (an admin may hold several programs).
- Role/program for new accounts come from `auth.users.raw_app_meta_data`, which only the service role can write. Users cannot self-assign roles, and public sign-up is disabled.
- **RLS on every table.** Anonymous users have no table access. Deactivated users fail every helper check, so they see nothing even with a live token.
- Privileged profile columns (`role`, `is_active`, `program_id`, `can_edit_activities`, `must_change_password`, `last_login_at`) are not updatable by clients (column grants). They change only through SECURITY DEFINER RPCs and Edge Functions.
- Program admins can edit their program profile, but a trigger blocks code, archive and delete changes unless the caller is a superadmin.
- **Audit log** triggers on profiles, memberships, programs, fiscal years and settings. Sign-ins are recorded as `LOGIN`.
- **Notifications** are written only by triggers and `notify()`, which clients cannot call. Users can only read, mark read or delete their own.

## User administration (Phase 2)

| Action                                                             | Who                                                         | Where it runs                                                                       |
| ------------------------------------------------------------------ | ----------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Create account                                                     | Superadmin (any role), Program admin (staff of own program) | `admin-users` Edge Function → `auth.admin.createUser`                          |
| Reset password (temporary or emailed link)                         | Same scope                                                  | `admin-users` Edge Function                                                       |
| Edit profile, toggle*can edit activities*, deactivate/reactivate | Same scope; role/program changes superadmin only            | `admin_update_user()` RPC                                                         |
| Force logout                                                       | Same scope                                                  | `admin_force_logout()` RPC: deletes sessions and rejects older tokens immediately |

Authorization lives in SQL (`can_admin_user()`), so the Edge Function and the RPCs enforce the same rules.
Both are covered by `tests/db/user-admin.test.ts`. New accounts always start with
`must_change_password = true`. Temporary passwords are shown once and never stored.

Run the function locally with `npx supabase functions serve admin-users`.
Deploy it with `npx supabase functions deploy admin-users`, then
`npx supabase secrets set ALLOWED_ORIGINS=https://<your-domain>`.

## Files & Document Repository (Phase 3)

Upload flow: the browser asks the `files` function for a ticket. The function checks `can_upload_attachment()`, validates type and size, and creates a *pending* row. The browser then PUTs the file **directly to R2** with a presigned URL (≤ 10 min). Finally the function HEADs the object and marks the row *ready*. Downloads use presigned GET URLs issued only after an RLS-checked read.

- Allowed types and max size come from Settings → System → File uploads. The hard cap is 25 MB.
- Object keys: `{PROGRAM|shared}/{year}/{attachment-id}/{safe-name}`. The bucket stays private.
- `<AttachmentsPanel entityType entityId programId canUpload />` attaches files to any record.
- The Documents page has been replaced by **Files and Links** (`/library`): presentations, spreadsheets, documents, pictures, folders and YouTube links from Google Drive, viewed inside PAYEW, each with a QR code (scan, or download as PNG). Uploading there waits for file storage.
- Versions share a `version_group_id`. "Move to Trash" hides every version from staff, and admins can restore them.

R2 setup: a private bucket, a CORS rule allowing `GET, PUT, HEAD` from your app origins (header `content-type`, expose `ETag`), and an R2 API token with *Object Read & Write* on that bucket. The secrets go in `supabase/functions/.env` locally, or `supabase secrets set` in production:
`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `ALLOWED_ORIGINS`.

## Beneficiaries (Phase 4)

- **One shared registry.** An FA is often served by several programs, so every active user can read all records and duplicates are caught across programs. Each record belongs to its *registering program*: only that program's writers (admins, plus staff allowed to edit) or the superadmin can edit it, and only admins can move it to Trash.
- **Duplicate detection.** Names are normalized (`beneficiary_name_key`: drops "Farmers", "Association", "Inc." and similar) and compared with `pg_trgm`. The form warns while you type, and Excel imports flag matches with existing records and within the file.
- **Locations.** `<LocationSelect>` (Province → Municipality/City → Barangay) is used everywhere. A database trigger keeps barangay ⊂ municipality ⊂ province consistent.
- **Excel.** Download a template (with an Instructions sheet and the valid list values), then import: columns are mapped automatically, every row is validated, nothing saves until you confirm, and each batch of up to 500 rows saves all-or-nothing. Export gives the filtered list as `.xlsx`.
- **Map.** Records with coordinates appear on an OpenStreetMap layer. For heavy production traffic, switch to a tile provider with a usage agreement.

## Activities & workflow engine (Phase 5)

- **Templates.** The DA-wide *Default FOD Workflow* has the 11 standard stages, with Procurement sub-steps (PR → RFQ/Bidding → Evaluation → Award → PO). Program admins copy it and keep several named workflows per program (Settings → Workflow). Each stage has a phase, responsible role, expected days, required documents, required fields and a "can be skipped" flag.
- **Snapshots.** Creating an activity copies its workflow into `activity_stage_progress` and computes planned dates from the start date. Later template edits never change existing activities. An admin can apply a newer or different workflow per activity, and stages with matching names keep their status.
- **Stage moves** go through `activity_stage_action()` (start / complete / skip / reopen). It enforces order, permissions, fiscal-year locks, required fields, required checklist items and sub-steps, and logs every move. Required documents become checklist items, which tick automatically when a file of that document type is attached.
- **Delayed / overdue** is computed in the `v_activities` view (Asia/Manila calendar): an activity is overdue when its due date has passed, and delayed when it is overdue or its current stage is past its planned end.
- **Codes** are assigned per program and year (`HVC-2026-0001`).
- **Activities (Physical)** lists the activities of the WFP by phase with monthly and quarterly targets or accomplishments (table or cards), a cumulative chart, and each activity's workflow. New activities are added in the WFP. Missing workflow fields and documents only warn; the activity's status is the WFP's Status column and can be set from either side.

## Comments, directives & notifications (Phase 6)

- **Comments** attach to activities, beneficiaries and directives (one level of replies, @mentions, edit/delete, live updates). Visibility is *program* (default), *admins only*, or *superadmin only*; replies inherit it, and mentions/notifications never leak a restricted thread.
- **Notes** are private, or shared with everyone who can see the record; they can be pinned.
- **Directives** are sent by program admins/superadmins to program members, who acknowledge and respond (optionally with a proposed date); the issuer closes or withdraws them. **Send Overdue Notice** (activity header / Discussion tab) is a directive pre-filled from Settings → System → Overdue notice template.
- **Notifications** go through `deliver()` (skips the actor, inactive users and muted types; de-duplicates). Users mute comment/mention/assignment/stage/deadline types under Notifications → Preferences; directives, overdue notices and escalations always arrive.
- **Daily sweep** `run_notification_sweep()` runs at 07:00 Asia/Manila via pg_cron (`payew-notification-sweep`): stage/checklist/directive reminders, and escalation of overdue activities and unanswered directives — level 1 the person responsible, level 2 + program admins, level 3 + superadmins (thresholds in Settings → System → Reminders & escalation). The superadmin can run it on demand from the Notifications page.

## Suppliers & procurement packages (Phase 6B · Addendum B)

- **Two workflow levels.** An activity runs its own lifecycle (Default FOD Workflow: design → approval → PPMP → *Procurement & Implementation* → liquidation → savings → closed). Each supplier/lot is a **package** with its own track (Default Package Workflow: specs → PR → solicitation → evaluation → award → delivery → inspection → ORS → DV → closed). Both run through the same engine (`activity_stage_progress.package_id`).
- **Derived progress.** The *Procurement & Implementation* stage completes automatically when every non-cancelled package is closed; a program admin may complete it earlier with a recorded justification.
- **Obligation order** is per package (after delivery & inspection, or at award before delivery) and can be switched until delivery starts.
- **Awards** go through `award_package` / `reaward_package`: blacklisted suppliers are blocked, suspended suppliers and expired PhilGEPS/permits warn, re-awards keep the previous supplier in `package_supplier_history`, contract changes need an admin and a reason. Savings = ABC − contract.
- **Suppliers** are shared by all programs (everyone reads; superadmins/program admins edit; only superadmins blacklist). Bank details and performance remarks are admin-only. The daily sweep warns admins 30 days before supplier papers expire.
- The classic 11-stage workflow stays available for single-supplier activities; existing activities keep it until switched.

## Finance: the WFP workbook (Addendum D)

The Work and Financial Plan is the one place money is typed. Everything else follows it.

- **Working files.** Finance → *Working files* holds three tabs of one workbook: **WFP**, **Savings** and **Allotments**. Each is an Excel-like sheet (formulas, formats, merge, freeze, dropdowns, checkboxes, hide/unhide rows and columns, outline by phase and project, undo, paste from Excel). Unsaved changes of every tab are kept together and recalculate across tabs; one Save stores them all. Formulas can read the other tabs (`=SUMIF(Savings!B:B, B15, Savings!D:D)`), *Insert from* picks cells on another tab, and inserting or deleting rows keeps other tabs' references on the same cells.
- **WFP template v4** (DA-CAR AWFP): Phase / Component, Projects, Activities, Unit of Measure, Annual Target, Object of Expenditure, Annual Budget, *Procurement Status* (PPMP / APP, PR Prepared, RFQ Status, PO Prepared), Obligation, Purchase Order, Disbursement, Status, Remarks. Under GRAND TOTAL, **FROM SAVINGS** and **TOTAL WITH SAVINGS** bring in the Savings tab's obligations and payments; the budget stays as approved.
- **Savings** holds items paid from balances of WFP items (Source of Savings and Object of Expenditure are dropdowns). It never changes the WFP's budget; its obligations and payments count in the WFP totals, the dashboard and the registers (marked *From savings*).
- **View-only sheets.** The **PPMP** (one card per general description, by UACS code), **APP** (one per activity, with procurement steps), **ORS register** and **DV register** are built from the saved WFP and Savings, shown as Cards or Document, exported as .xlsx, and stored on every save. Cards open in a dialog; remarks typed there are saved in the Remarks column of the WFP (or Savings) row.
- **Activities (Physical).** WFP rows with a project title and a unit of measure become activities (`sync_wfp_activities`), with monthly targets and accomplishments (BED 2) and the WFP's budget, obligated, disbursed, phase and status. Uploading the WFP again re-links them by title.
- **Uploads** must have the template's columns (or the DA-CAR AWFP form, which is converted). They open as a draft to clean up, then *Finalize*. The last 30 versions are kept.
- **Concurrent saves.** Sheets carry a version. When someone else saved first, PAYEW merges the two versions cell by cell (`mergeSheets`) and saves again; it stops only when both changed the same cell, or both added or removed rows.
- **Full screen.** The workbook can take the whole screen (browser full screen plus an overlay above the app's sidebar and header; dialogs still show). Below 1024 px wide it must be opened in full screen before it can be viewed or edited.
- **Export** writes a DA-branded workbook: letterhead with the DA-RFO-CAR logo, dropdown and checkbox validations, hidden rows and columns, phases as Excel groups, and formulas between the WFP and Savings tabs kept live.

The Phase 7 record-based finance (package Financial Tracker, ORS/DV forms, warn/block validations, payables, savings confirmations, finance reminders) is no longer reachable from the menus; its tables, RPCs and reminders are still installed.

## Approvals, progress & issues (Phase 8)

- **Requests** (`submit_approval`): staff submit them from the activity/package *Request* menu, *Request skip* on required stages, and *Request realignment* in Finance → Allotments. A delivery recorded before its ORS on an obligate-first package raises an *obligation-order exception* automatically.
- **Who decides** (`decide_approval`): program admins (or the superadmin) decide staff requests; the superadmin decides program admins' requests; nobody decides their own. Approving applies the change at once through the same RPCs as direct actions; rejecting needs a note. Requesters can withdraw pending requests.
- **Gates**: extending the due date of an *ongoing* activity or package needs an admin. With Settings → System → *Approvals & monitoring* → "Program admins need superadmin approval…", program admins' cancellations, re-awards, contract changes, extensions, workflow changes and realignments also go through requests.
- **Progress updates** record physical %, quantity and participants reached, a self-assessment (on track / at risk / delayed) and narrative; the obligated/disbursed amounts at that date are captured from the Financial Tracker.
- **Issues & risks**: any program member can raise one; owners, raisers and writers update it; high/critical ones notify program admins (critical: also the superadmin); resolving requires a resolution.
- **Reminders** (`run_monitoring_reminders`, pg_cron `payew-monitoring-reminders`): approvals waiting N days, overdue issues, and ongoing activities without a progress update in 30 days.

## Dashboard (Phase 9)

- **One call.** `dashboard_summary(fiscal_year_id, program_ids)` returns every figure as one jsonb document and follows the workspace FY and program selector. It runs as security definer so staff see program-level totals, but only for programs they belong to (superadmins: all).
- **KPIs**: allotment, obligated (ORS) with obligation rate, disbursed (DV) with disbursement rate, unobligated allotment with budget utilization. Colours follow Settings → System → *Dashboard color thresholds*; every rate carries an icon and a label.
- **Charts**: cumulative ORS/DV by month against the allotment; allotment/obligated/disbursed per expense class; packages by the phase of their current step; top suppliers (contract vs paid); spending per procurement category (ABC, contract, paid); unpaid ORS by age (0–30, 31–60, 61–90, 90+ days). Hover or focus any bar or point for the exact amounts.
- **Lists**: overdue activities and packages (most days late first) with *Send Overdue Notice* for program admins; deliveries scheduled in the next 30 days and late ones.
- **Needs attention**: your unanswered directives, approvals you can decide, overdue stages/tasks assigned to you, high/critical and overdue issues, payables unpaid 7+ days, flagged finance records, plans and savings awaiting an admin, suppliers with open packages and expiring papers.
- **Default layout** (Addendum D): WFP budget, obligated, disbursed and unobligated balance (savings included), budget/obligated/disbursed by phase, activities by WFP status, physical targets vs accomplishments, targets by quarter, and the largest activities. The earlier record-based panels are off by default and available under *Customize*.
- **Customizable dashboard.** *Customize* lets each user choose cards, drag them into position and resize them. The layout is saved per account; a superadmin can set the default others start with.
- **Compliance scorecard** per program: activities on schedule, ongoing activities with a progress update within the configured days, directives answered by their due date, obligation and disbursement rates, plans approved (of WFP/PPMP/APP), open high/critical issues.

## My Tasks, Calendar & Reports (Phase 10)

- **My Tasks** (`my_work_items()`): workflow stages assigned to you (or the current stage of activities/packages you are responsible for when nobody is assigned), checklist tasks, directives you haven't answered, approvals you can decide and issues you own, grouped as overdue / today / next 7 days / later. Checklist tasks can be ticked off from the list. The sidebar shows the count.
- **Calendar** (`calendar_events(from, to, programs)`): month grid or agenda. Activity implementation periods (shown on their first and last day), activity due dates, open stage targets, package solicitation (the first RFQ/solicitation step), award (actual, else planned), package due dates, deliveries, payment due (7 days after acceptance while unpaid), directive response deadlines and issue targets. Package events are colour-coded by procurement category; each group can be hidden, and the choice is remembered on the device. Clicking an event opens the activity, package, directive or issue.
- **Reports** (`/reports`) follow the FY and program selector, filter and sort in place, export the visible rows to Excel and print cleanly (navigation is hidden on paper):
  - *Budget Utilization* — by expense class, then activity → package → supplier
  - *Payables*, *Procurement Savings*
  - *Physical & Financial Accomplishment* (from the WFP and Activities (Physical)), *Beneficiaries Served* (`report_beneficiaries()`), *Compliance*
  - Reports marked *Package records* (Budget Utilization, Payables, Savings, Procurement Status, Supplier reports) read packages and the Phase 7 ORS/DV records, which the WFP does not fill
  - *Procurement Status* per package, *Supplier Performance* and *Supplier Awards & Payments* (`report_suppliers()`; ratings only for admins)

## Announcements, Audit Log, Trash, Profile & Guide (Phase 11)

- **Announcements**: the superadmin posts to everyone or any program; program admins post to their own programs. Posts can be pinned, marked important/urgent, scheduled (`publish_at`) and set to expire. Readers see live posts only; opening one marks it read (the sidebar shows unread). Everyone in the audience is notified once when the post goes live — immediately, or via `publish_due_announcements()` (pg_cron `payew-announcements`, hourly) for scheduled ones.
- **Audit Log** (superadmin): every tracked change with who, when, the record and a before/after view of the changed fields; filter by record type, action, person, dates or record ID; export a page as CSV. Follows the program selector (system-wide rows always show).
- **Trash** (`trash_items()` / `restore_trash_item()`): one list of soft-deleted activities, packages, beneficiaries, suppliers, files, allotments, announcements, programs and master-list entries, limited to what you manage; restore runs with your own permissions. Archived programs can be unarchived and closed/locked fiscal years reopened (superadmin).
- **Profile**: edit your name, position, office, province and contact number; upload a photo (any image the browser can open — JPG, PNG, WebP… up to 25 MB — is cropped to a square and compressed in the browser to a ~50 KB 512 px JPEG before it goes to R2 as a personal file); see your last 30 changes (`my_recent_activity()`).
- **User Guide**: searchable tutorials (including *Working with multiple suppliers*), FAQ and glossary (ABC, PR, RFQ, NOA, PO, SVP, ORS, DV, PPMP, WFP, APP, UACS, …).

## Working against a hosted Supabase project

```bash
npx supabase login
npx supabase link --project-ref <project-ref>        # from the project URL
npx supabase db push --include-seed                  # migrations + DEV seed (omit --include-seed in production)
npx supabase secrets set --env-file supabase/functions/.env
npx supabase functions deploy admin-users files sheets-fetch

# Load a module seed into an existing project (seeds/*.sql are safe to re-run):
npx supabase db query --linked -f supabase/seeds/02_beneficiaries.sql
npx supabase db query --linked -f supabase/seeds/03_activities.sql
npx supabase db query --linked -f supabase/seeds/04_collaboration.sql
npx supabase db query --linked -f supabase/seeds/05_suppliers_packages.sql
npx supabase db query --linked -f supabase/seeds/06_finance.sql
npx supabase db query --linked -f supabase/seeds/07_monitoring.sql
npx supabase db query --linked -f supabase/seeds/08_announcements.sql
```

In Dashboard → Authentication → URL Configuration, set Site URL `http://localhost:5173` and add the redirect `http://localhost:5173/reset-password`.

## Deployment

The full step-by-step guide is in **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**. In short:

1. Supabase: enable pg_cron, run `npx supabase db push`, then load **`supabase/reference.sql`** (programs, master lists, settings). It's safe to re-run. **Never** run `seed.sql` or `seeds/*.sql` in production; they create demo accounts.
2. Auth: turn off sign-ups, set the Site URL and the `/reset-password` redirect, and configure SMTP.
3. R2: a private bucket with a CORS rule for the site; its keys go into Edge Function secrets with `ALLOWED_ORIGINS`. Then deploy the `admin-users` and `files` functions.
4. Vercel: set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_APP_NAME` and `VITE_APP_FULL_NAME`. `vercel.json` provides the SPA rewrite and security headers.
5. Add the first user in Supabase Auth; on an empty system it becomes the superadmin. Then import locations from the PSA PSGC file (Settings → Master Lists → Locations), create the fiscal year and add users.
6. Run `supabase/checks/post_deploy.sql` in the SQL editor; every row should be `ok`.

CI (`.github/workflows/ci.yml`) runs typecheck, lint, all unit and database tests, and a production build on every push to `dev` or `prod` and on every pull request.

## Branches

There are two long-lived branches and no `main`:

- **`dev`**: the default branch, for daily work. It deploys to a Vercel preview backed by the dev Supabase project.
- **`prod`**: the live system. It changes only through a pull request from `dev`, and deploys to Vercel production.

The release flow and one-time GitHub, Vercel and Supabase settings are in [docs/DEPLOYMENT.md § Branches](docs/DEPLOYMENT.md#branches).
