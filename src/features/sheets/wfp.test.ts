import { describe, expect, it } from 'vitest'
import { convertAwfp, readBed, statusChoice, canConvertAwfp } from './convert'
import { matchActivity } from './match'
import {
  blankSheet,
  columnGroups,
  createEvaluator,
  deleteRows,
  followChanges,
  getCell,
  insertRows,
  mergeSheets,
  structuralChanges,
  hiddenSets,
  listFor,
  pasteText,
  setHidden,
  typeInto,
  unhideAll,
  type Sheet,
} from './model'
import { sheetFromTemplate, WFP_STATUSES, withSavingsRows } from './templates'
import { renumberWfp } from './numbering'
import { detectRoles, remarksColumn, wfpActivities, wfpOutline, wfpTotals } from './wfp'

const tsv = (rows: (string | number)[][]) => rows.map((r) => r.join('\t')).join('\n')
const evalOf = (name: string, sheet: Sheet) => createEvaluator({ sheets: new Map([[name, sheet]]) })
const read = (sheet: Sheet) => wfpActivities(sheet, 'WFP', evalOf('WFP', sheet))

describe('WFP activities', () => {
  it('reads phases, activities and the rows under them in the template', () => {
    let s = sheetFromTemplate('WFP')
    s = pasteText(
      s,
      { r: 5, c: 0 },
      tsv([
        ['Phase 2: Testing CRA technologies'],
        [
          '',
          'a. Training-workshop on vermi-composting',
          '',
          'Training',
          1,
          'Training Expense',
          100000,
          '',
          '',
          '',
          '',
          100000,
          98000,
        ],
        ['', '', 'Field day', '', '', 'Supplies', 20000],
        ['PMO'],
        ['', 'Mid-year assessment', '', 'Assessment', 1, 'Representation', 109500],
      ]),
    ).sheet
    s = typeInto(s, 7, 17, '50000')
    s = typeInto(s, 7, 18, 'TRUE')
    s = typeInto(s, 6, 20, 'Ongoing')

    expect(
      read(s).map((a) => [
        a.title,
        a.phase,
        a.unit,
        a.target,
        a.budget,
        a.obligated,
        a.disbursed,
        a.status,
      ]),
    ).toEqual([
      [
        'a. Training-workshop on vermi-composting',
        'Phase 2: Testing CRA technologies',
        'Training',
        1,
        120000,
        98000,
        50000,
        'Ongoing',
      ],
      ['Mid-year assessment', 'PMO', 'Assessment', 1, 109500, 0, 0, null],
    ])
  })

  it('gives the Status column a dropdown that users can change', () => {
    const s = sheetFromTemplate('WFP')
    expect(listFor(s, 20)).toEqual(WFP_STATUSES)
    expect(listFor(s, 0)).toBeNull()
  })

  it('finds the columns of an uploaded sheet by their headers', () => {
    const s = pasteText(
      blankSheet(5, 9),
      { r: 0, c: 0 },
      tsv([
        [
          'PROGRAM / ACTIVITY',
          'Unit of Measure',
          'Physical Target',
          'Object of Expenditure',
          'Annual Total',
          'TOTAL OBLIGATION',
          'PAID',
          'FOR DISBURSEMENT',
          'Status',
        ],
      ]),
    ).sheet
    const roles = detectRoles(s)
    const at = (id?: string) => s.cols.findIndex((c) => c.id === id)
    expect(
      [
        roles.pap,
        roles.unit,
        roles.target,
        roles.object,
        roles.budget,
        roles.obligated,
        roles.paid,
        roles.for_disbursement,
        roles.status,
      ].map(at),
    ).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
  })
})

describe('converting a one-column AWFP', () => {
  const awfp = pasteText(
    blankSheet(20, 12),
    { r: 0, c: 0 },
    tsv([
      [
        'MFO / PROGRAM, PROJECT, ACTIVITY',
        'Unit of Measure',
        'Annual Total',
        'Object of Expenditure',
        'Annual Budget',
        'TOTAL OBLIGATION',
        'PO #',
        'SUPPLIER',
        'PARTICULAR',
        'FOR DISBURSEMENT',
        'PAID',
        'REMARKS',
      ],
      ['LFP-CRA', '', '', '', 300000],
      ['Phase 2: Testing', '', '', '', 300000],
      ['2.1. No. of villages assisted'],
      ['2.1.4. Field school', 'Number', 5],
      ['2.1.4.1. Field school in Abra', '', '', 'Training Expense', 200000, 150000],
      ['', '', '', '', '', '', '256-1', 'GM Hotel', 'meals', 90000, 'TRUE'],
      ['a. Training on composting', 'Number', 1, 'Training Expense', 100000, 100000],
      ['Prepared by:'],
      ['JUAN DELA CRUZ', 'Agriculturist II'],
    ]),
  ).sheet
  const bed = pasteText(
    blankSheet(8, 16),
    { r: 0, c: 0 },
    tsv([
      [
        'PROGRAMS/ACTIVITY',
        'Unit of Measure',
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'May',
        'Jun',
        'Jul',
        'Aug',
        'Sep',
        'Oct',
        'Nov',
        'Dec',
        'STATUS',
      ],
      ['2.1.4. Field School', 'Site', 0, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 'Accomplished'],
      [
        'a. Training on composting production',
        'Training',
        0,
        0,
        0,
        0,
        1,
        0,
        0,
        0,
        0,
        0,
        0,
        0,
        'To be conducted in June',
      ],
    ]),
  ).sheet

  it('puts each level in its own column and keeps the money', () => {
    expect(canConvertAwfp(awfp)).toBe(true)
    const rows = readBed(bed, 'BED', evalOf('BED', bed))
    const out = convertAwfp(awfp, 'A', evalOf('A', awfp), { targets: rows, statuses: rows })
    const ev = evalOf('WFP', out)
    const cell = (r: number, c: number) => ev.value('WFP', r, c)
    expect([cell(5, 0), cell(6, 0), cell(7, 1), cell(8, 1), cell(9, 2)]).toEqual([
      'LFP-CRA',
      'Phase 2: Testing',
      '2.1. No. of villages assisted',
      '2.1.4. Field school',
      '2.1.4.1. Field school in Abra',
    ])
    expect([cell(10, 14), cell(10, 15), cell(10, 16), cell(10, 18)]).toEqual([
      '256-1',
      'GM Hotel',
      'meals',
      true,
    ])
    // Subtotals on headings are dropped; the grand total is recalculated.
    expect([cell(2, 6), cell(2, 12), cell(2, 19)]).toEqual([300000, 250000, 90000])
    expect(
      read(out).map((a) => [
        a.title,
        a.phase,
        a.budget,
        a.obligated,
        a.disbursed,
        a.status,
        a.targets?.[4],
      ]),
    ).toEqual([
      ['2.1.4. Field school', 'Phase 2: Testing', 200000, 150000, 90000, 'Accomplished', 5],
      ['a. Training on composting', 'Phase 2: Testing', 100000, 100000, 0, 'To be conducted', 1],
    ])
  })

  it('matches titles worded differently and maps status sentences', () => {
    const list = [{ id: '1', title: 'b. Training course training on miki production' }]
    expect(matchActivity('b. Training course on miki production', list)?.id).toBe('1')
    expect(matchActivity('Janitorial Services', list)).toBeUndefined()
    expect(statusChoice('Obligated, PO document under assessment')).toBe('Obligated')
    expect(statusChoice('Accomplished')).toBe('Accomplished')
    expect(statusChoice('')).toBeNull()
  })
})

describe('the working-file layout', () => {
  it('finds every column of a WFP whose headers say "Projects" and "Activities"', () => {
    const headers = [
      'Phase / Component',
      'Projects',
      'Activities',
      'Unit of Measure',
      'Annual Target',
      'Object of Expenditure',
      'Annual Budget',
      'PPMP or APP (use dropdown)',
      'PR (checkbox)',
      'RFQ (dropdown)',
      'P.O Prep (checkbox)',
      'Amount for Obligation',
      'Total Obligation',
      'Balance',
      'PO No.',
      'Supplier',
      'Particulars',
      'For Disbursement',
      'Paid',
      'Total Disbursement',
      'Status',
      'Remarks',
    ]
    const s = pasteText(blankSheet(3, 22), { r: 0, c: 0 }, tsv([headers])).sheet
    const roles = detectRoles(s)
    const at = (role: keyof typeof roles) => s.cols.findIndex((c) => c.id === roles[role])
    expect(
      (
        [
          'phase',
          'pap',
          'sub',
          'procurement',
          'pr',
          'rfq',
          'po_prepared',
          'for_obligation',
          'obligated',
          'po_no',
          'supplier',
          'particulars',
          'paid',
          'disbursed',
          'status',
          'remarks',
        ] as const
      ).map(at),
    ).toEqual([0, 1, 2, 7, 8, 9, 10, 11, 12, 14, 15, 16, 18, 19, 20, 21])
  })

  it('hides and shows rows and columns, and finds the column groups of the header', () => {
    let s = sheetFromTemplate('WFP')
    expect(columnGroups(s).map((g) => [g.label, g.from, g.to])).toContainEqual([
      'Procurement Status',
      7,
      10,
    ])
    s = setHidden(s, 'cols', 7, 10, true)
    s = setHidden(s, 'rows', 5, 6, true)
    expect([...hiddenSets(s).cols]).toEqual([7, 8, 9, 10])
    expect([...hiddenSets(s).rows]).toEqual([5, 6])
    s = setHidden(s, 'cols', 8, 8, false)
    expect([...hiddenSets(s).cols]).toEqual([7, 9, 10])
    // Hiding everything is refused: something must stay on screen.
    expect(setHidden(s, 'cols', 0, s.cols.length - 1, true)).toBe(s)
    expect(unhideAll(s).hidden).toBeUndefined()
  })
})

describe('numbering', () => {
  it('renumbers phases, activities, sub-activities and letters in order', () => {
    let s = sheetFromTemplate('WFP')
    s = pasteText(
      s,
      { r: 5, c: 0 },
      tsv([
        ['LFP-CRA'],
        ['Phase I: Initiation'],
        ['Phase 3: Testing'],
        ['', '2.1. No. of villages'],
        ['', '2.1.1.Expansion of composting', '', 'unit'],
        ['', '2.1.4. Field school', '', 'Number'],
        ['', '', '2.1.4.1. School in Abra'],
        ['', '', '3 grass cutter'],
        ['', '', '2.1.4.5. School in Apayao'],
        ['', 'New activity typed plainly', '', 'lot'],
        ['', '2.1.3. Trainings'],
        ['', 'a. Composting', '', 'Number'],
        ['', 'c. Potato', '', 'Number'],
        ['PMO'],
        ['', 'Office supplies', '', 'lot'],
      ]),
    ).sheet
    const out = renumberWfp(s, 'WFP', evalOf('WFP', s))
    const ev = evalOf('WFP', out)
    const col = (c: number) =>
      Array.from({ length: 15 }, (_, i) => ev.value('WFP', 5 + i, c)).filter(Boolean)
    expect(col(0)).toEqual(['LFP-CRA', 'Phase 1: Initiation', 'Phase 2: Testing', 'PMO'])
    expect(col(1)).toEqual([
      '2.1. No. of villages',
      '2.1.1. Expansion of composting',
      '2.1.2. Field school',
      '2.1.3. New activity typed plainly',
      '2.1.4. Trainings',
      'a. Composting',
      'b. Potato',
      'Office supplies',
    ])
    expect(col(2)).toEqual([
      '2.1.2.1. School in Abra',
      '3 grass cutter',
      '2.1.2.2. School in Apayao',
    ])
    // Running it again changes nothing.
    expect(renumberWfp(out, 'WFP', ev).cells).toEqual(out.cells)
  })

  it('totals the template columns and gives rows outline levels', () => {
    let s = sheetFromTemplate('WFP')
    s = pasteText(
      s,
      { r: 5, c: 0 },
      tsv([
        ['Phase 1'],
        [
          '',
          'Training',
          '',
          'Number',
          1,
          'Training Expense',
          100000,
          '',
          '',
          '',
          '',
          100000,
          90000,
        ],
        ['', '', 'Day two', '', '', 'Supplies', 20000],
      ]),
    ).sheet
    s = typeInto(s, 7, 17, '5000')
    s = typeInto(s, 7, 18, 'TRUE')
    const ev = evalOf('WFP', s)
    expect(wfpTotals(s, 'WFP', ev)).toEqual({
      budget: 120000,
      forObligation: 100000,
      obligated: 90000,
      forDisbursement: 5000,
      disbursed: 5000,
      savings: { forObligation: 0, obligated: 0, forDisbursement: 0, disbursed: 0 },
    })
    expect(wfpOutline(s, 'WFP', ev).slice(0, 9)).toEqual([null, null, null, null, null, 0, 1, 2, 2])
  })
})

describe('references between sheets', () => {
  it('keep pointing at the same cells when rows are inserted or deleted on the other sheet', () => {
    let savings = sheetFromTemplate('savings')
    savings = pasteText(
      savings,
      { r: 1, c: 0 },
      tsv([
        ['Billboard', '', '', 40000],
        ['Urea', '', '', 5000],
      ]),
    ).sheet
    let wfp = sheetFromTemplate('WFP')
    wfp = typeInto(wfp, 5, 1, '=Savings!D2+Savings!D3')
    wfp = typeInto(wfp, 5, 2, '=SUM(Savings!D2:D3)')
    const value = (w: Sheet, s: Sheet, c: number) =>
      createEvaluator({
        sheets: new Map([
          ['WFP', w],
          ['Savings', s],
        ]),
      }).value('WFP', 5, c)

    const inserted = insertRows(savings, 1, 2, 'Savings')
    const followed = followChanges(wfp, 'Savings', structuralChanges(savings, inserted))
    expect([value(followed, inserted, 1), value(followed, inserted, 2)]).toEqual([45000, 45000])
    expect(getCell(followed, 5, 1)?.f).toBe('Savings!D4+Savings!D5')

    const deleted = deleteRows(savings, 2, 1, 'Savings')
    const after = followChanges(wfp, 'Savings', structuralChanges(savings, deleted))
    expect(getCell(after, 5, 1)?.f).toBe('Savings!D2+#REF!')
    expect(getCell(after, 5, 2)?.f).toBe('SUM(Savings!D2:D2)')
    // Sorting is not a structural change.
    expect(structuralChanges(savings, { ...savings, rows: [...savings.rows].reverse() })).toEqual(
      [],
    )
  })
})

describe('remarks from the view-only sheets', () => {
  it('go into the Remarks column of the WFP and of the Savings sheet', () => {
    expect(remarksColumn(sheetFromTemplate('WFP'))).toBe(21)
    expect(remarksColumn(sheetFromTemplate('savings'))).toBe(18)
    expect(remarksColumn(sheetFromTemplate('allotments'))).toBe(7)
  })
})

describe('savings in the WFP', () => {
  it('adds the obligations and payments of the Savings tab to the WFP, not to its budget', () => {
    let wfp = sheetFromTemplate('WFP')
    wfp = pasteText(
      wfp,
      { r: 5, c: 0 },
      tsv([['Phase 1'], ['', 'Training', '', 'Number', 1, 'Training Expense', 100000]]),
    ).sheet
    wfp = typeInto(wfp, 6, 12, '90000')
    let savings = sheetFromTemplate('savings')
    // Item, source, object, amount from savings … amount for obligation (I), total obligation (J)
    savings = pasteText(
      savings,
      { r: 1, c: 0 },
      tsv([['Billboard', 'Training', 'CO: Other Structures', 8000, '', '', '', '', 7500, 7500]]),
    ).sheet
    savings = typeInto(savings, 1, 14, '7500')
    savings = typeInto(savings, 1, 15, 'TRUE')
    const ev = createEvaluator({
      sheets: new Map([
        ['WFP', wfp],
        ['Savings', savings],
      ]),
    })
    const at = (r: number, c: number) => ev.value('WFP', r, c)
    // Row 3 FROM SAVINGS, row 4 TOTAL WITH SAVINGS: budget, total obligation, balance, paid.
    expect([at(3, 0), at(3, 6), at(3, 12), at(3, 13), at(3, 19)]).toEqual([
      'FROM SAVINGS',
      null,
      7500,
      -8000,
      7500,
    ])
    expect([at(4, 0), at(4, 6), at(4, 12), at(4, 13), at(4, 19)]).toEqual([
      'TOTAL WITH SAVINGS',
      100000,
      97500,
      2000,
      7500,
    ])
    const t = wfpTotals(wfp, 'WFP', ev)!
    expect([t.budget, t.obligated, t.disbursed, t.savings.obligated]).toEqual([
      100000, 97500, 7500, 7500,
    ])
    // Without a Savings tab the rows are zero, not errors.
    const alone = createEvaluator({ sheets: new Map([['WFP', wfp]]) })
    expect(alone.value('WFP', 3, 12)).toBe(0)
  })

  it('gives a WFP made before the savings rows its two rows, once', () => {
    const old = deleteRows(sheetFromTemplate('WFP'), 3, 2, 'WFP')
    const before = { ...old, freeze: { ...old.freeze, rows: 3 } }
    const upgraded = withSavingsRows(before)
    const ev = createEvaluator({ sheets: new Map([['WFP', upgraded]]) })
    expect([ev.value('WFP', 3, 0), ev.value('WFP', 4, 0), upgraded.freeze.rows]).toEqual([
      'FROM SAVINGS',
      'TOTAL WITH SAVINGS',
      5,
    ])
    expect(getCell(upgraded, 2, 6)?.f).toBe(getCell(sheetFromTemplate('WFP'), 2, 6)?.f)
    expect(withSavingsRows(upgraded)).toBe(upgraded)
    expect(withSavingsRows(before).rows[3].id).toBe(upgraded.rows[3].id)
  })
})

describe('saving when someone else saved first', () => {
  it('keeps both sets of changes when they touch different cells', () => {
    const base = sheetFromTemplate('savings')
    const mine = typeInto(base, 1, 0, 'Billboard')
    const theirs = typeInto(base, 2, 0, 'Urea')
    const merged = mergeSheets(base, mine, theirs)!
    expect(merged.conflicts).toEqual([])
    expect([getCell(merged.sheet, 1, 0)?.v, getCell(merged.sheet, 2, 0)?.v]).toEqual([
      'Billboard',
      'Urea',
    ])
  })

  it('names the cells both changed, and refuses when both added or removed rows', () => {
    const base = sheetFromTemplate('savings')
    const merged = mergeSheets(base, typeInto(base, 1, 0, 'A'), typeInto(base, 1, 0, 'B'))!
    expect(merged.conflicts).toEqual(['A2'])
    // Their inserted rows are kept, with my edit in place by row id.
    const theirs = insertRows(base, 1, 2, 'Savings')
    const mine = typeInto(base, 1, 0, 'Billboard')
    const both = mergeSheets(base, mine, theirs)!
    expect(both.sheet.rows.length).toBe(base.rows.length + 2)
    expect(getCell(both.sheet, 3, 0)?.v).toBe('Billboard')
    expect(mergeSheets(base, insertRows(base, 1, 1, 'Savings'), theirs)).toBeNull()
  })
})
