/** User Guide content: tutorials, FAQ and glossary. Plain text; "\n" starts a new paragraph. */

export interface Tutorial {
  id: string
  title: string
  summary: string
  /** Numbered steps. */
  steps: string[]
  tips?: string[]
  /** In-app page this tutorial is about. */
  link?: { to: string; label: string }
}

export const TUTORIALS: Tutorial[] = [
  {
    id: 'getting-started',
    title: 'Getting started',
    summary: 'Sign in, pick your fiscal year and program, and find your way around.',
    steps: [
      'Sign in with the email and temporary password from your administrator. You will be asked to set your own password the first time.',
      'Use the Fiscal year and Program selectors in the top bar. Almost every page — Dashboard, Finance, Activities (Physical), Calendar, Reports — follows them.',
      'Program staff and admins see their own programs; the superadmin can also choose "All programs".',
      'Press Ctrl+K (or click the search box) to jump to any activity, package, supplier, beneficiary or page.',
      'Open Profile from the menu at the top right to update your name, position, contact number and photo.',
    ],
    tips: [
      'The bell shows notifications; mute the types you don’t need under Notifications → Preferences. Directives, overdue notices and escalations always arrive.',
      'My Tasks lists everything waiting on you in one place.',
    ],
    link: { to: '/dashboard', label: 'Open the Dashboard' },
  },
  {
    id: 'planning',
    title: 'The WFP: the working file',
    summary:
      'The WFP is the one sheet you type in. The PPMP, APP, ORS and DV registers are built from it.',
    steps: [
      'Go to Finance → WFP. The columns follow the DA-CAR AWFP: Phase / Component, Projects, Activities, Unit of Measure, Annual Target, Object of Expenditure and Annual Budget, then Procurement Status, Obligation, Purchase Order, Disbursement, Status and Remarks.',
      'Procurement Status has four columns: PPMP / APP (Not yet in PPMP, In PPMP, In APP, In supplemental PPMP / APP), PR Prepared (checkbox), RFQ Status (Preparing, Posted / Floating, Abstract of Bids / Quotations, Not applicable) and PO Prepared (checkbox).',
      'Click a cell and type, as in Excel. Double-click a cell to place the cursor inside it; long text opens in a box that grows so you can read all of it. Formulas start with “=”.',
      'Use the open button at the start of a row to see the whole row as a form and edit every column at once.',
      'Click Save. Numbering of phases, projects and activities is put in order, Activities (Physical) is updated, and the PPMP, APP, ORS and DV registers are rebuilt from the WFP.',
      'The Σ row pinned at the bottom shows the column totals while you scroll.',
    ],
    tips: [
      'A row counts as an activity when it has a title in Projects and a unit of measure.',
      'Uploading the WFP again keeps the activities: they are matched by title, so their accomplishments stay.',
      'History keeps the last 30 saved versions, and can start over from the template.',
    ],
    link: { to: '/finance', label: 'Open the WFP' },
  },
  {
    id: 'excel-features',
    title: 'Working like in Excel: expand, collapse and hide',
    summary: 'Fold phases, hide rows and columns, and show or hide whole column groups.',
    steps: [
      'Click the arrow beside a phase or project row number to collapse or expand the rows under it. Outline in the toolbar expands everything, or shows phases and projects, or phases only.',
      'To hide rows or columns, select them, right-click and choose Hide (or use Rows & columns → Hide selected rows / columns).',
      'A green bar on a row number or column letter marks hidden rows or columns there. Click it to show them again, or choose Rows & columns → Show all hidden rows and columns.',
      'Outline → Column groups hides or shows a whole group at once, such as Procurement Status or Purchase Order.',
      'Hidden rows and columns are saved with the sheet and stay hidden in the exported Excel file. Phases and projects also become Excel groups there, with + and − buttons.',
    ],
    link: { to: '/finance', label: 'Open the WFP' },
  },
  {
    id: 'workbook',
    title: 'The WFP workbook: tabs and formulas between them',
    summary: 'WFP, Savings and Allotments are tabs of one workbook, like an Excel file.',
    steps: [
      'Finance shows two groups of tabs. Working files (WFP, Savings, Allotments) are where you type; they are the tabs of one workbook, also shown at the bottom of the sheet as in Excel. A dot on a tab means it has unsaved changes.',
      'Formulas can use the other tabs, as in Excel: =SUM(Savings!D:D) or =SUMIF(Savings!B:B, B15, Savings!D:D) brings the savings amounts into the WFP. They recalculate as you type, before saving.',
      'While writing a formula, click a tab name beside the formula bar (Insert from Savings) to select cells on that tab. The reference, such as Savings!D2:D9, goes into your formula.',
      'Inserting or deleting rows on one tab keeps the other tab’s formulas pointing at the same cells. A formula whose cell was deleted shows #REF!.',
      'Save stores every changed tab at once, and Discard drops the changes of every tab.',
      'Full screen (beside the tabs at the bottom) gives the workbook the whole screen; Exit full screen or Esc returns. On phones and tablets the workbook opens with an “Open in full screen” button in the middle: the sheet is used in full screen there.',
      'Exporting the WFP gives one Excel file with the WFP and Savings tabs, and the formulas between them keep working in Excel.',
    ],
    tips: [
      'For totals, prefer SUMIF over whole columns (Savings!B:B) to single cells: they stay right however rows move.',
      'Selected cells are tinted green, and their row numbers and column letters are highlighted.',
    ],
    link: { to: '/finance', label: 'Open the WFP' },
  },
  {
    id: 'savings',
    title: 'Programmed savings',
    summary:
      'Items paid from the balances of WFP activities, kept apart so the WFP stays as approved.',
    steps: [
      'Go to Finance → Savings (under Working files). Start from the template, or upload the Savings tab of an exported WFP workbook.',
      'Add one row per item: what it is, the WFP item the balance comes from (Source of Savings, a dropdown of the WFP’s activities), the object of expenditure and the amount.',
      'Track its procurement, obligation and payment in the same columns as the WFP.',
      'The cards on top compare the balances of accomplished or cancelled WFP activities with what has been programmed, and show what is still available.',
      'The WFP shows the Savings under GRAND TOTAL: the FROM SAVINGS row adds up the Savings tab’s obligations and payments (and takes what is programmed from savings off the balance), and TOTAL WITH SAVINGS gives the WFP with them. The dashboard’s Obligated, Disbursed and Balance include them too.',
    ],
    tips: [
      'Savings never change the WFP’s budget. Their obligations and payments count in TOTAL WITH SAVINGS and on the dashboard, and appear in the PPMP, APP, ORS and DV marked “From savings”.',
      'Exporting the WFP puts the Savings in a second tab of the same workbook.',
    ],
    link: { to: '/finance?sheet=savings', label: 'Open Savings' },
  },
  {
    id: 'sheet-views',
    title: 'Sheet, Cards and Document views',
    summary: 'Ways to look at the finance sheets.',
    steps: [
      'The WFP, Savings and Allotments have a Sheet | Cards | Document switch beside the sheet’s name.',
      'Sheet is the Excel-like grid with the toolbar: number formats, bold and colours, alignment, merge, borders, rows and columns, freeze, dropdowns, outline and clean-up tools.',
      'Cards shows one card per activity in the WFP (budget, obligated, disbursed, balance) and one card per row in the other sheets. Click a card to edit the whole row, then Save.',
      'Document is a read-only page with the DA-CAR letterhead for reading and printing. Use “Print or save as PDF”.',
      'The PPMP, APP, ORS and DV registers have Cards and Document only, because they are built from the WFP.',
    ],
    link: { to: '/finance', label: 'Open Finance' },
  },
  {
    id: 'upload-export',
    title: 'Uploading and exporting sheets',
    summary:
      'Bring in an Excel file or Google Sheet that follows the template, and export a presentable workbook.',
    steps: [
      'In a finance sheet click Upload, then choose an .xlsx file or paste a Google Sheets link. Download the template from the same dialog if you need a copy.',
      'The upload is accepted only when its columns match the template. The dialog tells you what does not match.',
      'An accepted upload opens as a draft. Clean it up — remove empty rows, fix formats — then click Finalize to replace the current sheet, or Discard draft.',
      'Export downloads an .xlsx with the DA-CAR logo, title, colours and totals, ready to present.',
    ],
    link: { to: '/finance', label: 'Open Finance' },
  },
  {
    id: 'activities',
    title: 'Activities (Physical) and their workflow',
    summary:
      'Monthly and quarterly physical targets and accomplishments, with each activity’s workflow and status.',
    steps: [
      'Activities come from the WFP. “New activity” takes you to the WFP: add a row with the activity and its unit of measure, then save.',
      'The chart at the top compares cumulative targets with accomplishments by month. Below it, activities are grouped by phase with their monthly and quarterly figures.',
      'Switch between Targets and Accomplished, and between Table and Cards.',
      'Click an activity to open it: enter monthly targets and accomplishments, and see its budget, obligated and disbursed amounts from the WFP.',
      'On the activity’s Workflow tab, Start and Complete each stage. Missing details or documents only show a warning — you can still complete the stage.',
      'Set the Status on the Workflow tab. It is the same Status as in the WFP, so changing it in either place changes both, and the dashboard graphs it.',
    ],
    tips: [
      'An activity removed from the WFP stays here marked “Not in WFP”, so its records are not lost.',
      'Staff need “can edit activities” on their account to change activities.',
    ],
    link: { to: '/activities', label: 'Open Activities (Physical)' },
  },
  {
    id: 'packages',
    title: 'Working with multiple suppliers (procurement packages)',
    summary:
      'Split an activity into packages — lodging, meals, supplies… — each with its own supplier, workflow and money.',
    steps: [
      'Open the activity → Packages tab → Add package. Pick a template (Lodging, Meals, Transportation, Supplies/Materials, Venue, Printing, Equipment, Honoraria/Services, Other) to pre-fill the category and expense class.',
      'Enter the ABC (Approved Budget for the Contract). The sum of package ABCs should stay within the activity budget.',
      'Each package runs its own steps in parallel: Specifications → PR → Solicitation (RFQ/SVP/bidding) → Evaluation → Award (NOA/PO) → Delivery → Inspection → ORS → DV → Closed. Packages never wait for each other.',
      'Award the package to a supplier. Blacklisted suppliers are blocked; suspended ones and expired PhilGEPS/permits show a warning. Savings (ABC − contract) are suggested automatically.',
      'Choose when the package is obligated: after delivery & inspection (default) or at award, before delivery. You can switch until the first delivery.',
      'Record deliveries (partial deliveries are fine) and accept them with an IAR. The money — PO No., supplier, amount for obligation, payments — is typed in the WFP on the rows under the activity.',
      'The activity’s Procurement & Implementation stage completes by itself when every non-cancelled package is closed.',
    ],
    tips: [
      'Re-award a package if a supplier fails; the previous supplier stays in its history.',
      'Split, merge or cancel packages from the package menu; each change asks for a reason and is logged.',
      'The Packages tab has table, board and timeline views.',
    ],
    link: { to: '/activities', label: 'Open Activities' },
  },
  {
    id: 'finance',
    title: 'PPMP, APP, ORS and DV: built from the WFP',
    summary: 'These sheets are view only. Every saved change in the WFP and Savings shows here.',
    steps: [
      'Finance shows the Working files first (WFP, Savings, Allotments), then the group Built from the WFP · view only (PPMP, APP, ORS register, DV register).',
      'PPMP: one card per general description. The same object of expenditure from different activities is combined into one card, under its UACS code when Settings → UACS Object Codes has it. Inside are the activities, budgets, procurement steps, suppliers and PO numbers.',
      'APP: one card per activity, with MOOE, capital outlay and how many items reached each step: In PPMP / APP, PR prepared, RFQ, PO prepared, obligated.',
      'ORS register: every purchase with a supplier or PO and an amount. DV register: every amount for disbursement, paid or not yet paid.',
      'Click any card to open it in full. Type remarks there and choose Save remarks: they are kept in the Remarks column of that row in the WFP (or Savings), so they show everywhere the row appears.',
      'To change figures, click “Edit in the WFP”. Export downloads the sheet as a DA-styled Excel file.',
      'Allotments is typed directly: SARO, sub-allotments and other releases.',
    ],
    link: { to: '/finance?tab=ppmp', label: 'Open the PPMP' },
  },
  {
    id: 'approvals',
    title: 'Requests and approvals',
    summary: 'Ask for extensions, cancellations, stage skips, re-awards and more.',
    steps: [
      'Use the Request menu on an activity or package, or “Request skip” on a stage.',
      'Write the justification. Program admins (or the superadmin) decide; you cannot decide your own request.',
      'Approved requests take effect immediately. Rejected ones show the decider’s note.',
    ],
    link: { to: '/approvals', label: 'Open Approvals' },
  },
  {
    id: 'monitoring',
    title: 'Progress updates, issues and directives',
    summary: 'Report progress, raise issues, and respond to directives and overdue notices.',
    steps: [
      'On an activity’s Progress tab, add an update: physical %, quantity, participants, a self-assessment and a short narrative. The obligated and disbursed amounts are captured for you.',
      'On the Issues tab, raise an issue or risk with its severity. High and critical ones notify the program admins.',
      'Directives and overdue notices arrive in Directives and My Tasks. Acknowledge them, then respond with a status update and a revised target date.',
      'Admins can send an overdue notice from the activity, the package, or straight from the Dashboard’s Overdue panel.',
    ],
    link: { to: '/directives', label: 'Open Directives' },
  },
  {
    id: 'calendar-tasks',
    title: 'My Tasks and the Calendar',
    summary: 'See what’s due and when.',
    steps: [
      'My Tasks groups your stages, checklist tasks, directives, approvals and issues into Overdue, Today, Next 7 days and Later. Tick checklist tasks off right there.',
      'The Calendar shows activity dates, stage targets, package solicitations, awards, deliveries, payment due dates, directive deadlines and issue targets.',
      'Package events are colour-coded by category; use the checkboxes to hide groups. Switch to Agenda for a list.',
      'Click any event to open it.',
    ],
    link: { to: '/calendar', label: 'Open the Calendar' },
  },
  {
    id: 'reports',
    title: 'The Dashboard and Reports',
    summary: 'See the budget, obligations, disbursements and physical progress at a glance.',
    steps: [
      'The Dashboard opens with the WFP budget, Obligated, Disbursed and Unobligated balance, then budget by phase, activities by status, physical targets against accomplishments, targets by quarter and the largest activities.',
      'Click Customize to move, resize, hide or add cards. Reset returns to the default layout.',
      'To show your own figure, select cells in a finance sheet, right-click and choose “Show on dashboard”, or use the card button on the Σ totals row. Name the card and it appears under Customize → Cards.',
      'Reports lists the utilization, accomplishment, procurement, beneficiary and compliance reports. Filter or sort, then Export .xlsx or Print.',
      'Physical & Financial Accomplishment takes its figures from the WFP and from the monthly accomplishments in Activities (Physical).',
    ],
    tips: [
      'Reports marked “Package records” read procurement packages and the earlier ORS/DV records, which the WFP does not fill. For WFP figures use the Dashboard, Physical & Financial Accomplishment, or Finance → PPMP, APP, ORS and DV.',
    ],
    link: { to: '/dashboard', label: 'Open the Dashboard' },
  },
  {
    id: 'files-links',
    title: 'Files and Links',
    summary:
      'Keep presentations, spreadsheets, documents, pictures and links in one place, each with a QR code.',
    steps: [
      'Open Files and Links and click “Link a file”.',
      'In Google Drive choose Share → “Anyone with the link” → Viewer, copy the link and paste it. Give it a name; the kind is detected for you.',
      'Click a card to view the file inside PAYEW. Google Slides, Sheets, Docs, Drive files and folders, pictures and YouTube open in place; other links open in a new tab.',
      'Every card has a QR code. Scan it with a phone to open the file, or click it to enlarge and Download PNG for slides and printed handouts.',
    ],
    tips: [
      'Files are linked for now, not uploaded. Uploading straight to PAYEW will be turned on once file storage is available.',
      'Removing a link does not delete the file in Drive.',
    ],
    link: { to: '/library', label: 'Open Files and Links' },
  },
  {
    id: 'records',
    title: 'Beneficiaries and suppliers',
    summary: 'Keep the shared master lists clean.',
    steps: [
      'Beneficiaries and Suppliers are shared by all programs. Before adding one, the system checks for similar names (and TINs for suppliers) to avoid duplicates. Both can be imported from and exported to Excel.',
      'Supplier profiles show packages, totals awarded and paid, on-time delivery and ratings. Bank details and ratings are visible to admins only.',
      'Deleted records go to Trash, where admins can restore them.',
    ],
    link: { to: '/beneficiaries', label: 'Open Beneficiaries' },
  },
]

export interface Faq {
  q: string
  a: string
}

export const FAQS: Faq[] = [
  {
    q: 'I can’t edit an activity. Why?',
    a: 'Program staff need “can edit activities” turned on by an admin. Locked fiscal years and archived programs are read-only for everyone.',
  },
  {
    q: 'Why was my upload not accepted?',
    a: 'Uploads must have the same columns as the sheet’s template. Download the template from the Upload dialog, paste your data into it and upload again.',
  },
  {
    q: 'Why can’t I type in the PPMP, APP, ORS or DV?',
    a: 'They are built from the WFP and the Savings so the figures always agree. Make the change in the WFP and save; these sheets follow.',
  },
  {
    q: 'Where do items bought with savings go?',
    a: 'In the Savings tab of the WFP workbook, not in the WFP sheet, so the WFP’s budget and totals stay as approved. They still show in the PPMP, APP, ORS and DV, marked “From savings”.',
  },
  {
    q: 'I added an activity in the WFP but it is not in Activities (Physical).',
    a: 'Save the WFP first. The row also needs an activity title and a unit of measure. You can run it again from “Linked sheets” → “Update linked sheets now”.',
  },
  {
    q: 'Can I complete a workflow stage without all the details?',
    a: 'Yes. Missing fields and documents are shown as a warning only.',
  },
  {
    q: 'Where did the Documents page go?',
    a: 'It was replaced by Files and Links, where files are linked from Google Drive and each has a QR code.',
  },
  {
    q: 'Someone else saved the WFP while I was editing it. Do I lose my changes?',
    a: 'No. When you save, PAYEW combines your changes with theirs as long as you changed different cells, and tells you it did. If you both changed the same cell, it names the cell and keeps your changes unsaved so you can reload and check.',
  },
  {
    q: 'Why does a report show zeros for obligations?',
    a: 'Reports marked “Package records” read the earlier ORS/DV records. Obligations and payments are now typed in the WFP: see the Dashboard, Physical & Financial Accomplishment, or Finance → ORS and DV registers.',
  },
  {
    q: 'When does the Procurement & Implementation stage finish?',
    a: 'Automatically, when every package that isn’t cancelled is closed. A program admin can complete it earlier with a written justification.',
  },
  {
    q: 'Who receives an overdue notice?',
    a: 'By default the person assigned to the current stage and the responsible person. Notices that aren’t answered escalate to program admins and then to the superadmin.',
  },
  {
    q: 'I deleted something by mistake.',
    a: 'Ask a program admin (or the superadmin) to restore it from Trash. Files keep all their versions.',
  },
  {
    q: 'How do I stop getting so many notifications?',
    a: 'Notifications → Preferences lets you mute comments, mentions, assignments, stage and task reminders, delivery and progress reminders. Directives, overdue notices, approvals and escalations can’t be muted.',
  },
  {
    q: 'Do reports include all programs?',
    a: 'They follow the Program selector in the top bar. The superadmin can pick “All programs”.',
  },
]

export interface Term {
  term: string
  meaning: string
}

export const GLOSSARY: Term[] = [
  {
    term: 'ABC',
    meaning: 'Approved Budget for the Contract — the ceiling for a procurement package.',
  },
  {
    term: 'Allotment',
    meaning: 'Authority to incur obligations, issued through a SARO or sub-allotment (SAA).',
  },
  { term: 'APP', meaning: 'Annual Procurement Plan — consolidated from the PPMPs.' },
  {
    term: 'BUR',
    meaning: 'Budget Utilization Rate/Report — obligations against the allotment or budget.',
  },
  {
    term: 'CO',
    meaning: 'Capital Outlay — expense class for equipment, infrastructure and other assets.',
  },
  { term: 'DR', meaning: 'Delivery Receipt — the supplier’s proof of delivery.' },
  { term: 'DV', meaning: 'Disbursement Voucher — authorizes a payment against one or more ORS.' },
  {
    term: 'Expense class',
    meaning: 'PS, MOOE or CO; allotments and obligations are tracked per class.',
  },
  { term: 'FA', meaning: 'Farmers’ Association — a common beneficiary type.' },
  {
    term: 'IAR',
    meaning: 'Inspection and Acceptance Report — confirms a delivery was inspected and accepted.',
  },
  {
    term: 'MOOE',
    meaning:
      'Maintenance and Other Operating Expenses — expense class for supplies, travel, trainings, etc.',
  },
  { term: 'NOA', meaning: 'Notice of Award — tells the winning supplier the contract is theirs.' },
  { term: 'NTP', meaning: 'Notice to Proceed — authorizes the supplier to start.' },
  {
    term: 'ORS',
    meaning:
      'Obligation Request and Status — commits (obligates) part of the allotment to a purpose.',
  },
  {
    term: 'Package',
    meaning: 'A procurement lot within an activity with its own supplier, workflow and money.',
  },
  { term: 'Payables', meaning: 'Delivered and accepted but not yet paid.' },
  {
    term: 'PhilGEPS',
    meaning:
      'Philippine Government Electronic Procurement System; suppliers need a valid registration.',
  },
  { term: 'PO', meaning: 'Purchase Order — the contract document for goods.' },
  {
    term: 'PPMP',
    meaning: 'Project Procurement Management Plan — what a unit plans to procure, by month.',
  },
  { term: 'PR', meaning: 'Purchase Request — the request that starts a procurement.' },
  { term: 'PS', meaning: 'Personnel Services — expense class for salaries and benefits.' },
  { term: 'RFQ', meaning: 'Request for Quotation — the solicitation sent to suppliers.' },
  { term: 'SAA', meaning: 'Sub-Allotment Advice — passes part of an allotment down to an office.' },
  { term: 'SARO', meaning: 'Special Allotment Release Order — releases an allotment from DBM.' },
  {
    term: 'Savings',
    meaning: 'ABC minus the contract amount; confirmed savings can be realigned.',
  },
  {
    term: 'SVP',
    meaning: 'Small Value Procurement — a negotiated procurement mode for small amounts.',
  },
  { term: 'TIN', meaning: 'Taxpayer Identification Number — used to spot duplicate suppliers.' },
  { term: 'TOR', meaning: 'Terms of Reference — specifications for services.' },
  {
    term: 'UACS',
    meaning:
      'Unified Accounts Code Structure — the government’s account codes for objects of expenditure.',
  },
  { term: 'WFP', meaning: 'Work and Financial Plan — the year’s targets and budget by month.' },
]
