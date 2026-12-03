# Addendum D: Free-form finance sheets (2026-11-12)

Replaces the record-based finance screens (plan grids, allotment/ORS/DV forms,
payables, savings) with Excel-like sheets. Decided by the product owner: finance
data is edited directly in the sheets; it is no longer linked to activities,
packages or ORS/DV records.

**Sheets.** One sheet each for WFP, PPMP, APP, Allotments, ORS and DV, per program
and fiscal year. Cells hold values, formulas (Excel syntax, including other sheets
such as `=SUM(ORS!H:H)`) and formatting: bold, italic, underline, strike, colors,
alignment, wrap, number formats, borders, merged cells, frozen panes, column widths
and row heights. Editing: type, paste from Excel or Google Sheets, fill handle,
Ctrl+D, insert and delete rows or columns, sort, undo and redo.

**Templates.** New sheets start from a built-in layout. Changing the header row or
the number of columns makes the sheet "Custom".

**Uploads.** An Excel, CSV or OpenDocument file, or a shared Google Sheet, opens as
a draft that keeps its own columns, formulas and formatting. The user cleans it up
(remove empty rows and columns, trim spaces, convert numbers stored as text, replace
formulas with values, clear formatting, unmerge) and then finalizes it, which makes
it the sheet. The replaced version stays in Version history.

**Saving.** Saves are refused when someone else saved first. The last 30 versions
are kept and can be restored. Sheet contents are kept out of the audit log; the
log records each save.

**Export.** A styled .xlsx: title and subtitle, a frozen and repeated header row,
filters, thin rules, bold total rows, peso and number formats, landscape A4 fitted
to the page width, page numbers. Formulas stay formulas; formulas that read other
sheets are written as values.

**Dashboard cards.** Selected cells become a card ("Show on dashboard"): a name,
optional details, a calculation (sum, average, count, smallest, largest, first
value), a format and an optional second line. A card can instead be a line under
"Total budget for the year". Cards follow their cells when rows are inserted. The
finance cards that read ORS/DV records were removed from the dashboard.

**Not changed.** Reports, approvals (savings) and the database tables for the old
finance records remain; they no longer receive new data from the Finance page.

## Update (2026-11-12): WFP template, Activities (Physical), row dialogs, DA exports

**WFP template.** Follows the DA-CAR AWFP monitoring layout: PAP; physical target
(unit of measure, annual total); financial target (object of expenditure, four
quarters, annual total); obligation (amount for obligation, total obligation,
balance); procurement (PO No., supplier, particulars); disbursement (for
disbursement, a Paid checkbox, total disbursement); remarks. The grand total sits
above the rows. Users can still change it; History offers "Start over from the template".

**WFP → Activities.** A WFP row with a PAP and a unit of measure is an activity. Its
budget is the row's annual total, or the sum of its line items; obligated and
disbursed add up the rows under it (disbursed counts rows with Paid ticked) until
the next activity or subtotal heading. Saving or finalizing the WFP creates or
updates the activities (`sync_wfp_activities`), adopting an activity with the same
title that was typed in before. A row that leaves the WFP marks its activity "Not in
WFP"; nothing is deleted. The "Activities" button on the WFP shows which columns
feed the activities and lets users point them elsewhere.

**Activities (Physical).** Monthly and quarterly targets and accomplishments in the
BED 2 layout, a cumulative line chart, totals, status filters and search. Clicking an
activity shows its workflow, monthly targets and accomplishments (editable), status,
and its budget, obligated, disbursed and balance from the WFP. Workflow tracking stays
on the activity page. The board view and the stage, province, responsible and date
filters were removed. Importing the BED 2 or "ACCOMPLISHMENT_ BED 2" tab fills the
monthly figures of matching activities (titles are matched loosely) and adds the rest.

**Row dialogs.** Any row of a finance sheet opens as a form (hover the row number, or
right-click → Open row details). For WFP rows it also shows the activity it belongs to.

**Exports.** Department of Agriculture look: the DA seal, "Republic of the Philippines /
Department of Agriculture / Regional Field Office · Cordillera Administrative Region",
the title in green, a gold rule, green headers with a gold underline, light gold total
rows and soft green bands. The seal (public/brand/da-logo.png) is the public-domain
rendering from Wikimedia Commons; replace the file to use another version.

## Update 2 (2026-11-12): template-only uploads, WFP hierarchy, dropdowns

**Uploads.** A file or Google Sheet tab is accepted only if it has every column of
the sheet's template (any order, extra columns ignored, header found in the first 30
rows). Its rows are copied into a fresh template, so formulas, formats and dropdowns
are always the template's. For the WFP, the DA-CAR AWFP form (one column for phases,
activities and sub-activities) is also accepted and converted. Other tabs are refused
with the list of missing columns. "Download the template" gives the file to fill in.

**WFP template (v3).** Phase / Component, Activity, Sub-activity in separate columns;
unit and annual target; object of expenditure and annual budget (no quarter or month
columns); obligation; procurement; disbursement with a Paid checkbox; Status (a
dropdown); remarks. Wider columns; long text wraps.

**Dropdowns.** Any column can have a list of choices (toolbar → Dropdown). The WFP
Status column starts with Accomplished, Ongoing, Obligated, For procurement, To be
conducted, Delayed, Cancelled.

**BED 2 with the WFP.** When uploading, the monthly physical targets (BED 2 tab) and
statuses (accomplishment tab) are matched to activities by title. Targets fill an
activity's monthly targets only while they are still empty. Phase and status show on
the Activities page, which groups activities by phase.

**Start fresh.** `supabase/scripts/clear_activities.sql` empties activities and what
hangs from them; finance sheets, accounts and master lists stay.

**Layout.** Finance and Activities use the full screen width; row and activity dialogs
are wider.

## Update 3 (2026-11-12): numbering, outline, WFP totals on the dashboard

**Numbering.** Saving a WFP puts its numbering in order: "Phase 1:", "1.1.", "1.1.1.",
"a.", "b."… Existing numbers decide how deep a row sits; rows typed without a number in
the Activity column join the level around them. Headings that are not "Phase …" (LFP-CRA,
PMO) and the rows under them stay unnumbered. "Fix numbering" does the same on demand.

**Outline.** Phase and activity rows have expand/collapse arrows; the Outline menu shows
phases only, phases and activities, or everything. Phase groups on the Activities page
collapse too. Collapsing is a view setting and is not saved.

**Totals.** A pinned bottom row sums each number column. Clicking a total offers it as a
dashboard card. The dashboard also has built-in cards from the WFP (budget, obligated,
disbursed, unobligated balance), listed under Customize → Cards.

**Type size.** Sheets use 14px text; exports use 11–11.5pt with a larger title block.

## Update 4 (2026-11-12): WFP as the main input, relaxed workflow, files page

**WFP feeds other sheets.** Saving the WFP reflects its rows into the ORS register
(rows with a supplier or PO), DV register (rows with an amount for disbursement), PPMP
(budget lines) and APP (one row per activity). Reflected rows stay linked to their WFP
row; the columns that follow the WFP are overwritten on each save, the rest are typed on
the sheet. The WFP's "Linked sheets" button shows this and can run it on demand.
Activities are no longer created on the Activities page.

**Status.** An activity's status is the Status column of its WFP row. It can be set from
the activity's workflow tab or its dialog, which writes it into the WFP. The dashboard
and the Activities page chart activities by this status.

**Workflow.** Empty required fields and open required checklist items no longer block a
stage; the app lists them as still missing. Stage order, sub-steps and open packages are
still checked.

**Dashboard default.** WFP budget, obligated, disbursed and balance; cards made from
sheet cells; physical targets vs accomplishments; activities by status; budget and
obligations by phase; then the existing panels.

**Presentations & Files (/library).** Links to Google Drive files (Slides, Sheets, Docs,
PDFs, pictures, folders), YouTube and other https links, per program. Drive files,
pictures and YouTube show inside PAYEW; other links open in a new tab. Uploading waits
for file storage.

**Sidebar.** The "Programs" section is "Plans & Operations"; Finance comes before
Activities (Physical).

## Update 5 — the WFP as the working file (2026-12-02)

**Working files and display sheets.** The WFP is where everything is typed. Savings and
Allotments are also typed in. The PPMP, APP, ORS register and DV register are built from
the saved WFP and Savings, shown as Cards or Document only, and exported from the same
data. Saving the WFP or the Savings replaces the stored copies of the four display
sheets when their values change (version history keeps the old ones).

**WFP template v4 (`wfp-awfp-v4`).** Four procurement columns after Annual Budget, under
"Procurement Status": PPMP / APP (dropdown: Not yet in PPMP, In PPMP, In APP, In
supplemental PPMP / APP), PR Prepared (checkbox), RFQ Status (dropdown: Preparing,
Posted / Floating, Abstract of Bids / Quotations, Not applicable), PO Prepared
(checkbox). Columns B and C are headed "Projects" and "Activities". The O–Q group is
"Purchase Order". Header detection accepts these names and the v3 names.

**Savings (`savings`).** A sheet of its own beside the WFP for items paid from balances,
so the WFP's budget and totals never change. Columns: Item / Activity, Source of Savings
(dropdown of WFP activities), Object of Expenditure, Amount from Savings, the four
procurement columns, obligation, PO, disbursement, Status, Remarks. Its items reach the
PPMP, APP, ORS and DV marked "From savings". The WFP export carries it as a second tab.

**PPMP grouping.** Budget lines with the same object of expenditure are one PPMP entry,
keyed by UACS code when the account title matches Settings → UACS Object Codes, or by a
normalised description otherwise ("Training Expense" = "Training Expenses").

**Hide and unhide.** Rows and columns can be hidden (stored by id on the sheet), shown
again from a marker on the row number or column letter, or all at once. Column groups
come from the merged labels of the first header row. Exports keep hidden rows and
columns, write list validations for dropdown and checkbox columns, and turn WFP phases
and projects into Excel outline groups.

**Re-uploading the WFP.** `sync_wfp_activities` adopts an activity by title when its old
WFP row is gone from the sheet, so an upload with new row ids keeps the activities and
their accomplishments instead of creating duplicates.

## Update 6 — one workbook, savings in the totals, safer saves (2026-12-02)

**Workbook.** WFP, Savings and Allotments are the tabs of one workbook (top tab group
*Working files*, and Excel-style tabs under the sheet). Their unsaved changes live together
(`useWorkbook`), recalculate across tabs as you type, survive switching Finance tabs, and are
stored by one Save. *Insert from* beside the formula bar picks cells on another tab.
Inserting or deleting rows or columns moves the other tabs' references to them
(`structuralChanges` + `followChanges`); a deleted target becomes `#REF!`. Exports keep
formulas between tabs of the same workbook live.

**Savings in the WFP.** Two rows under GRAND TOTAL: *FROM SAVINGS* sums the Savings tab's
amount for obligation, total obligation, for disbursement and total disbursement
(`IFERROR(SUMIFS(Savings!J:J, Savings!A:A, "<>TOTAL"), 0)`) and takes the amount programmed
from savings off the balance; *TOTAL WITH SAVINGS* adds them to GRAND TOTAL with the budget
unchanged. Data rows start at row 6 (index 5). WFPs saved before this get the rows when
loaded (`withSavingsRows`, fixed row ids), and keep them on the next save. `wfpTotals`, the
dashboard (headline cards, a *From savings* bar by phase) and the Document view include
them. The Savings tab's *Object of Expenditure* is a dropdown of the WFP's objects, the UACS
account titles and values already typed.

**Concurrent saves.** The workbook remembers the version each tab started from. When
`save_finance_sheet` reports that someone saved first (`40001`), the client loads the newer
version and merges cell by cell (`mergeSheets`): edits to different cells combine; the same
cell changed on both sides, or rows/columns added or removed on both sides, stop the save with
the cells named. Remarks and statuses written from other pages go through the same check.

**View-only sheets.** Cards have a three-level heading (kind, title, context) and open a
dialog with every detail; remarks typed there go into the WFP (or Savings) row's Remarks
column, or into the workbook's unsaved changes when there are any. Procurement steps show
only what the WFP marks (a later step no longer ticks earlier ones). "For obligation"
(Amount for Obligation) and "Total obligation" are shown apart.

**Reports.** *Physical & Financial Accomplishment* reads the WFP (budget, obligated,
disbursed, phase, status) and the monthly targets and accomplishments of Activities
(Physical). Reports that still read packages and Phase 7 ORS/DV records are marked
*Package records*.

**Grid.** Selected cells are tinted with a ring on the active cell, selected row numbers and
column letters are highlighted, and the grid sizes itself to the window so its bottom
scrollbar and totals are always on screen. `IFERROR`/`IFNA` now catch errors raised while
evaluating their argument (e.g. a missing sheet).

**Full screen (2026-12-03).** The WFP workbook has a *Full screen* button. It puts the whole
page in the browser's full screen (not the workbook element, so dialogs, dropdowns and menus
rendered in portals still show) and lays the workbook over the app's sidebar and header; the
grid re-measures its room inside it. Leaving the browser's full screen (Esc) leaves it too.
On screens narrower than 1024 px the workbook is shown dimmed and inert behind a centred
*Open in full screen* button, so it is only viewed and edited at full size.
