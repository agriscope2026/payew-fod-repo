// Starting layouts for each finance sheet. Editing the header row or adding or
// removing columns turns a sheet into a custom one.
import { colName } from './formula'
import {
  blankSheet,
  getCell,
  insertRows,
  setCells,
  styleRange,
  type CellUpdate,
  type ColumnRole,
  type NumberFormat,
  type Sheet,
  type SheetKind,
} from './model'

interface TemplateColumn {
  header: string
  width: number
  fmt?: NumberFormat
  /** Summed in the total row. */
  total?: boolean
  /** Formula for each data row; {r} is the row number. */
  each?: string
  /** A checkbox (TRUE / FALSE) in each data row. */
  check?: boolean
  /** Dropdown choices for the column. */
  list?: readonly string[]
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const money = (header: string, extra: Partial<TemplateColumn> = {}): TemplateColumn => ({
  header,
  width: 120,
  fmt: 'number',
  total: true,
  ...extra,
})
const text = (header: string, width = 140): TemplateColumn => ({ header, width })
const date = (header: string): TemplateColumn => ({ header, width: 104, fmt: 'date' })
const checkbox = (header: string, width = 90): TemplateColumn => ({ header, width, check: true })

/** Choices of the WFP Status column; users can change them (Dropdown in the toolbar). */
export const WFP_STATUSES = [
  'Accomplished',
  'Ongoing',
  'Obligated',
  'For procurement',
  'To be conducted',
  'Delayed',
  'Cancelled',
]
/** Where the item stands in the procurement plans. */
export const PLAN_STATUSES = ['Not yet in PPMP', 'In PPMP', 'In APP', 'In supplemental PPMP / APP']
/** Request for quotation, from preparing it to the abstract of the bids received. */
export const RFQ_STATUSES = [
  'Preparing',
  'Posted / Floating',
  'Abstract of Bids / Quotations',
  'Not applicable',
]

export interface SheetTemplate {
  key: string
  name: string
  columns: TemplateColumn[]
}

const TEMPLATES: Record<SheetKind, SheetTemplate> = {
  // The DA-CAR AWFP monitoring layout with Phase, Activity and Sub-activity in
  // their own columns; see wfpTemplate() for its two-row header.
  WFP: {
    key: 'wfp-awfp-v4',
    name: 'DA-CAR AWFP',
    columns: [
      text('Phase / Component', 260),
      text('Projects', 380),
      text('Activities', 300),
      text('Unit of Measure', 120),
      { header: 'Annual Target', width: 100, fmt: 'integer' },
      text('Object of Expenditure', 260),
      money('Annual Budget', { width: 150 }),
      { header: 'PPMP / APP', width: 170, list: PLAN_STATUSES },
      checkbox('PR Prepared'),
      { header: 'RFQ Status', width: 200, list: RFQ_STATUSES },
      checkbox('PO Prepared'),
      money('Amount for Obligation', { width: 150 }),
      money('Total Obligation', { width: 150 }),
      money('Balance', { each: 'IF(G{r}="","",G{r}-M{r})', width: 140 }),
      text('PO No.', 120),
      text('Supplier', 240),
      text('Particulars', 260),
      money('For Disbursement', { width: 150 }),
      checkbox('Paid', 70),
      money('Total Disbursement', { each: 'IF(S{r}=TRUE,R{r},"")', width: 150 }),
      { header: 'Status', width: 170, list: WFP_STATUSES },
      text('Remarks (include name of beneficiary)', 320),
    ],
  },
  // Items paid from balances (savings) of WFP items. Kept apart from the WFP so they
  // never change its budget, but their obligations and payments still count.
  savings: {
    key: 'savings-v1',
    name: 'Programmed savings',
    columns: [
      text('Item / Activity', 300),
      text('Source of Savings (WFP item)', 300),
      text('Object of Expenditure', 240),
      money('Amount from Savings', { width: 150 }),
      { header: 'PPMP / APP', width: 170, list: PLAN_STATUSES },
      checkbox('PR Prepared'),
      { header: 'RFQ Status', width: 200, list: RFQ_STATUSES },
      checkbox('PO Prepared'),
      money('Amount for Obligation', { width: 150 }),
      money('Total Obligation', { width: 150 }),
      money('Balance', { each: 'IF(D{r}="","",D{r}-J{r})', width: 140 }),
      text('PO No.', 120),
      text('Supplier', 220),
      text('Particulars', 240),
      money('For Disbursement', { width: 150 }),
      checkbox('Paid', 70),
      money('Total Disbursement', { each: 'IF(P{r}=TRUE,O{r},"")', width: 150 }),
      { header: 'Status', width: 170, list: WFP_STATUSES },
      text('Remarks', 260),
    ],
  },
  PPMP: {
    key: 'ppmp-v1',
    name: 'PPMP',
    columns: [
      text('Code', 90),
      text('General description', 280),
      { header: 'Quantity', width: 80, fmt: 'integer' },
      text('Unit', 80),
      money('Unit cost'),
      money('Estimated budget', { each: 'C{r}*E{r}', width: 130 }),
      text('Mode of procurement', 160),
      ...MONTHS.map((m) => ({ header: m, width: 64 })),
      text('Remarks', 200),
    ],
  },
  APP: {
    key: 'app-v1',
    name: 'APP',
    columns: [
      text('Code', 90),
      text('Procurement project', 280),
      text('PMO / end-user', 140),
      text('Mode of procurement', 160),
      date('Advertisement'),
      date('Bid opening'),
      date('Notice of award'),
      date('Contract signing'),
      text('Source of funds', 120),
      money('MOOE'),
      money('CO'),
      money('Total', { each: 'J{r}+K{r}', width: 130 }),
      text('Remarks', 200),
    ],
  },
  allotments: {
    key: 'allotments-v1',
    name: 'Allotments',
    columns: [
      date('Date'),
      text('SARO / SAA No.', 140),
      text('Kind', 110),
      text('Expense class', 100),
      text('Object of expenditure', 200),
      text('Fund source', 120),
      money('Amount', { width: 140 }),
      text('Remarks', 220),
    ],
  },
  obligations: {
    key: 'ors-v1',
    name: 'ORS register',
    columns: [
      date('Date'),
      text('ORS No.', 130),
      text('Payee', 200),
      text('Particulars', 260),
      text('Activity', 200),
      text('Expense class', 100),
      text('Object of expenditure', 180),
      money('Amount', { width: 140 }),
      text('Remarks', 200),
    ],
  },
  disbursements: {
    key: 'dv-v1',
    name: 'DV register',
    columns: [
      date('Date'),
      text('DV No.', 130),
      text('ORS No.', 130),
      text('Payee', 200),
      text('Particulars', 240),
      money('Gross amount', { width: 130 }),
      money('Tax withheld'),
      money('Other deductions'),
      money('Net amount', { each: 'IF(F{r}="","",F{r}-G{r}-H{r})', width: 130 }),
      text('Check / ADA No.', 130),
      text('Remarks', 200),
    ],
  },
}

export const templateFor = (kind: SheetKind) => TEMPLATES[kind]

const DEFAULT_DATA_ROWS = 30
export const HEADER_FILL = '#e2e8f0'

/** A new sheet laid out from the template: header, empty rows, a total row. */
export function sheetFromTemplate(kind: SheetKind, dataRows?: number): Sheet {
  if (kind === 'WFP') return wfpTemplate(dataRows)
  const DATA_ROWS = Math.max(dataRows ?? DEFAULT_DATA_ROWS, 5)
  const t = TEMPLATES[kind]
  const totalRow = DATA_ROWS + 1
  let sheet = blankSheet(totalRow + 10, t.columns.length)
  sheet = {
    ...sheet,
    cols: sheet.cols.map((c, i) => ({ ...c, w: t.columns[i].width })),
    freeze: { rows: 1, cols: 1 },
  }

  const updates: CellUpdate[] = t.columns.map((col, c) => ({ r: 0, c, cell: { v: col.header } }))
  t.columns.forEach((col, c) => {
    if (col.each || col.check) {
      for (let r = 1; r <= DATA_ROWS; r++) {
        updates.push({
          r,
          c,
          cell: col.each ? { f: col.each.replace(/\{r\}/g, String(r + 1)) } : { v: false },
        })
      }
    }
    if (col.total) {
      const letter = colName(c)
      updates.push({ r: totalRow, c, cell: { f: `SUM(${letter}2:${letter}${totalRow})` } })
    }
  })
  updates.push({ r: totalRow, c: 0, cell: { v: 'TOTAL' } })
  sheet = setCells(sheet, updates)

  const last = t.columns.length - 1
  sheet = styleRange(
    sheet,
    { r1: 0, c1: 0, r2: 0, c2: last },
    {
      b: true,
      bg: HEADER_FILL,
      wrap: true,
      valign: 'middle',
      border: { b: true },
    },
  )
  sheet = { ...sheet, rows: sheet.rows.map((row, i) => (i === 0 ? { ...row, h: 40 } : row)) }
  sheet = styleRange(
    sheet,
    { r1: totalRow, c1: 0, r2: totalRow, c2: last },
    { b: true, border: { t: true } },
  )
  t.columns.forEach((col, c) => {
    if (col.fmt)
      sheet = styleRange(sheet, { r1: 1, c1: c, r2: totalRow, c2: c }, (old) => ({
        ...old,
        fmt: col.fmt,
      }))
  })
  return withLists(sheet, t)
}

/** The template's dropdown columns, as the sheet's lists. */
function withLists(sheet: Sheet, t: SheetTemplate): Sheet {
  const lists: Record<string, string[]> = {}
  t.columns.forEach((col, c) => {
    if (col.list) lists[sheet.cols[c].id] = [...col.list]
  })
  return Object.keys(lists).length
    ? { ...sheet, lists: { ...(sheet.lists ?? {}), ...lists } }
    : sheet
}

/** Where the data rows of a kind's template start, and its column headers. */
export const templateDataStart = (kind: SheetKind) => (kind === 'WFP' ? WFP_FIRST_ROW : 1)
export const templateHeaders = (kind: SheetKind) => TEMPLATES[kind].columns.map((c) => c.header)

/** The parts of a layout that make it the template: column count and header texts. */
export function layoutSignature(sheet: Sheet) {
  return JSON.stringify([
    sheet.cols.length,
    sheet.cols.map((_, c) => String(getCell(sheet, 0, c)?.v ?? '').trim()),
  ])
}

const signatures = new Map<SheetKind, string>()
export function matchesTemplate(kind: SheetKind, sheet: Sheet) {
  if (!signatures.has(kind)) signatures.set(kind, layoutSignature(sheetFromTemplate(kind)))
  return layoutSignature(sheet) === signatures.get(kind)
}

const WFP_GROUPS: { label: string; from: number; to: number }[] = [
  { label: 'Programs, Projects, Activities', from: 0, to: 2 },
  { label: 'Physical Target', from: 3, to: 4 },
  { label: 'Financial Target', from: 5, to: 6 },
  { label: 'Procurement Status', from: 7, to: 10 },
  { label: 'Obligation', from: 11, to: 13 },
  { label: 'Purchase Order', from: 14, to: 16 },
  { label: 'Disbursement', from: 17, to: 19 },
]
/** Column positions of the WFP template, by role. */
export const WFP_COLUMNS = {
  phase: 0,
  pap: 1,
  sub: 2,
  unit: 3,
  target: 4,
  object: 5,
  budget: 6,
  procurement: 7,
  pr: 8,
  rfq: 9,
  po_prepared: 10,
  for_obligation: 11,
  obligated: 12,
  balance: 13,
  po_no: 14,
  supplier: 15,
  particulars: 16,
  for_disbursement: 17,
  paid: 18,
  disbursed: 19,
  status: 20,
  remarks: 21,
} as const

/** Under GRAND TOTAL: what the Savings sheet adds, then the totals with it. */
export const SAVINGS_ROW_LABEL = 'FROM SAVINGS'
export const WITH_SAVINGS_LABEL = 'TOTAL WITH SAVINGS'
/** First data row of the WFP: two header rows, GRAND TOTAL and the two savings rows. */
export const WFP_FIRST_ROW = 5

/** Savings column (letter) that feeds each WFP column of the FROM SAVINGS row. */
const FROM_SAVINGS: Partial<Record<keyof typeof WFP_COLUMNS, string>> = {
  for_obligation: 'I',
  obligated: 'J',
  for_disbursement: 'O',
  disbursed: 'Q',
}
const fromSavings = (letter: string) =>
  `IFERROR(SUMIFS(Savings!${letter}:${letter},Savings!A:A,"<>TOTAL"),0)`

/**
 * The FROM SAVINGS and TOTAL WITH SAVINGS rows, under the GRAND TOTAL at `totalRow`.
 * The budget stays as approved: savings move money between items, they add none. What
 * is programmed from savings is taken off the balance.
 */
function savingsRowCells(totalRow: number): CellUpdate[] {
  const from = totalRow + 1
  const withRow = totalRow + 2
  const at = (c: number) => `${colName(c)}`
  const C = WFP_COLUMNS
  const out: CellUpdate[] = [
    { r: from, c: 0, cell: { v: SAVINGS_ROW_LABEL } },
    {
      r: from,
      c: C.remarks,
      cell: { v: 'From the Savings tab. Savings use balances of WFP items, so the budget stays.' },
    },
    { r: withRow, c: 0, cell: { v: WITH_SAVINGS_LABEL } },
    // The same budget; balance after what is programmed from savings.
    { r: withRow, c: C.budget, cell: { f: `${at(C.budget)}${totalRow + 1}` } },
    { r: from, c: C.balance, cell: { f: `-${fromSavings('D')}` } },
  ]
  for (const [role, letter] of Object.entries(FROM_SAVINGS)) {
    const c = C[role as keyof typeof C]
    out.push({ r: from, c, cell: { f: fromSavings(letter) } })
  }
  for (const c of [C.for_obligation, C.obligated, C.balance, C.for_disbursement, C.disbursed]) {
    out.push({
      r: withRow,
      c,
      cell: { f: `${at(c)}${totalRow + 1}+${at(c)}${from + 1}` },
    })
  }
  return out
}

function styleSavingsRows(sheet: Sheet, totalRow: number): Sheet {
  const last = sheet.cols.length - 1
  let next = styleRange(
    sheet,
    { r1: totalRow + 1, c1: 0, r2: totalRow + 1, c2: last },
    { i: true, bg: '#fef9e7', color: '#7a5d00' },
  )
  next = styleRange(
    next,
    { r1: totalRow + 2, c1: 0, r2: totalRow + 2, c2: last },
    { b: true, bg: '#e8f3ea', border: { b: true } },
  )
  for (const c of Object.values(WFP_COLUMNS)) {
    const fmt = TEMPLATES.WFP.columns[c]?.fmt
    if (fmt)
      next = styleRange(next, { r1: totalRow + 1, c1: c, r2: totalRow + 2, c2: c }, (old) => ({
        ...old,
        fmt,
      }))
  }
  return next
}

/**
 * Adds the FROM SAVINGS and TOTAL WITH SAVINGS rows to a WFP made before they existed
 * (GRAND TOTAL right above the data). Returns the same sheet when it has them, or when
 * it is not in the template layout.
 */
export function withSavingsRows(sheet: Sheet): Sheet {
  const totalRow = 2
  const label = (r: number) =>
    String(getCell(sheet, r, 0)?.v ?? '')
      .trim()
      .toUpperCase()
  if (label(totalRow) !== 'GRAND TOTAL' || label(totalRow + 1) === SAVINGS_ROW_LABEL) return sheet
  if (sheet.cols.length !== TEMPLATES.WFP.columns.length) return sheet
  if (
    templateHeaders('WFP').some((h, c) => {
      const top = String(getCell(sheet, 1, c)?.v ?? getCell(sheet, 0, c)?.v ?? '').trim()
      return top !== h
    })
  )
    return sheet
  let next = insertRows(sheet, totalRow + 1, 2, 'WFP')
  // Fixed ids, so loading the same old WFP twice gives the same rows.
  const base = sheet.rows[totalRow].id
  next = {
    ...next,
    rows: next.rows.map((row, i) =>
      i === totalRow + 1
        ? { ...row, id: `${base}-savings` }
        : i === totalRow + 2
          ? { ...row, id: `${base}-with-savings` }
          : row,
    ),
  }
  next = setCells(next, savingsRowCells(totalRow))
  next = styleSavingsRows(next, totalRow)
  return { ...next, freeze: { ...next.freeze, rows: Math.max(next.freeze.rows, WFP_FIRST_ROW) } }
}

/**
 * The AWFP monitoring layout: grouped two-row header, the grand total on top, and
 * rows below. Put a phase in the first column, an activity (with its unit of measure)
 * in the second, and its sub-activities in the third. Rows under an activity hold its
 * line items (object of expenditure), purchase orders and payments.
 */
export function wfpTemplate(dataRows = DEFAULT_DATA_ROWS + 10): Sheet {
  const t = TEMPLATES.WFP
  const last = t.columns.length - 1
  const statusCol = last - 1
  const totalRow = 2
  const first = WFP_FIRST_ROW
  const end = first + dataRows - 1
  let sheet = blankSheet(end + 1, t.columns.length)
  sheet = {
    ...sheet,
    cols: sheet.cols.map((c, i) => ({ ...c, w: t.columns[i].width })),
    freeze: { rows: WFP_FIRST_ROW, cols: 2 },
    merges: [
      { r: 0, c: statusCol, rs: 2, cs: 1 },
      { r: 0, c: last, rs: 2, cs: 1 },
      ...WFP_GROUPS.map((g) => ({ r: 0, c: g.from, rs: 1, cs: g.to - g.from + 1 })),
    ],
  }
  const updates: CellUpdate[] = [
    { r: 0, c: statusCol, cell: { v: t.columns[statusCol].header } },
    { r: 0, c: last, cell: { v: t.columns[last].header } },
    ...WFP_GROUPS.map((g) => ({ r: 0, c: g.from, cell: { v: g.label } })),
    ...t.columns.slice(0, statusCol).map((col, c) => ({ r: 1, c, cell: { v: col.header } })),
    { r: totalRow, c: 0, cell: { v: 'GRAND TOTAL' } },
  ]
  t.columns.forEach((col, c) => {
    if (col.total) {
      const letter = colName(c)
      updates.push({
        r: totalRow,
        c,
        cell: { f: `SUM(${letter}${first + 1}:${letter}${end + 1})` },
      })
    }
    for (let r = first; r <= end; r++) {
      if (col.each) updates.push({ r, c, cell: { f: col.each.replace(/{r}/g, String(r + 1)) } })
      if (col.check) updates.push({ r, c, cell: { v: false } })
    }
  })
  updates.push(...savingsRowCells(totalRow))
  sheet = setCells(sheet, updates)
  sheet = styleRange(
    sheet,
    { r1: 0, c1: 0, r2: 1, c2: last },
    {
      b: true,
      bg: HEADER_FILL,
      wrap: true,
      align: 'center',
      valign: 'middle',
      border: { b: true },
    },
  )
  sheet = styleRange(
    sheet,
    { r1: totalRow, c1: 0, r2: totalRow, c2: last },
    { b: true, bg: '#f1f5f9', border: { b: true } },
  )
  sheet = styleSavingsRows(sheet, totalRow)
  for (const c of [0, 1, 2, 5, WFP_COLUMNS.particulars, last]) {
    sheet = styleRange(sheet, { r1: first, c1: c, r2: end, c2: c }, (old) => ({
      ...old,
      wrap: true,
      valign: 'top',
    }))
  }
  sheet = styleRange(sheet, { r1: first, c1: 0, r2: end, c2: 0 }, (old) => ({ ...old, b: true }))
  t.columns.forEach((col, c) => {
    if (col.fmt)
      sheet = styleRange(sheet, { r1: totalRow, c1: c, r2: end, c2: c }, (old) => ({
        ...old,
        fmt: col.fmt,
      }))
  })
  const id = (c: number) => sheet.cols[c].id
  return withLists(
    {
      ...sheet,
      rows: sheet.rows.map((row, i) => (i === 1 ? { ...row, h: 48 } : row)),
      roles: Object.fromEntries(
        Object.entries(WFP_COLUMNS)
          .filter(([role]) => role !== 'balance')
          .map(([role, c]) => [role, id(c)]),
      ) as Partial<Record<ColumnRole, string>>,
    },
    t,
  )
}
