import { describe, expect, it } from 'vitest'
import {
  appProjects,
  budgetLines,
  disbursements,
  matchCode,
  obligations,
  ppmpGroups,
} from './derive'
import { createEvaluator, pasteText, typeInto, type Sheet } from './model'
import { savingsLines, wfpLines } from './reflect'
import { sheetFromTemplate, WFP_COLUMNS as C } from './templates'

const tsv = (rows: (string | number)[][]) => rows.map((r) => r.join('\t')).join('\n')
const evalOf = (name: string, sheet: Sheet) => createEvaluator({ sheets: new Map([[name, sheet]]) })
/** A WFP row with values at the named template columns. */
const row = (values: Partial<Record<keyof typeof C, string | number>>) => {
  const out: (string | number)[] = Array(22).fill('')
  for (const [k, v] of Object.entries(values)) out[C[k as keyof typeof C]] = v
  return out
}

function wfp() {
  let s = sheetFromTemplate('WFP')
  s = pasteText(
    s,
    { r: 5, c: 0 },
    tsv([
      row({ phase: 'Phase 2' }),
      row({ pap: 'a. Training on composting', unit: 'Number', target: 1 }),
      row({
        object: 'Training Expense',
        budget: 100000,
        procurement: 'In APP',
        rfq: 'Posted / Floating',
      }),
      row({
        for_obligation: 60000,
        po_no: '256-1',
        supplier: 'GM Hotel',
        particulars: 'meals',
        for_disbursement: 60000,
      }),
      row({ object: 'Office Supplies Expense', budget: 30000, procurement: 'In PPMP' }),
      row({ pap: 'b. Training on potato seeds', unit: 'Number', target: 1 }),
      row({ object: 'Training Expenses', budget: 50000 }),
      row({ object: 'CO: Other Structures', budget: 1000000 }),
      row({ for_obligation: 994961.2, po_no: '254-1475', supplier: 'Sissi-It Construction' }),
    ]),
  ).sheet
  s = typeInto(s, 7, C.pr, 'TRUE')
  return typeInto(s, 8, C.paid, 'TRUE')
}
const linesOf = (s: Sheet) => wfpLines(s, 'WFP', evalOf('WFP', s))

describe('the display sheets built from the WFP', () => {
  it('groups budget lines with the purchases under them and tracks their stage', () => {
    const lines = budgetLines(linesOf(wfp()))
    expect(lines.map((b) => [b.activity, b.object, b.budget, b.purchases.length, b.stage])).toEqual(
      [
        ['a. Training on composting', 'Training Expense', 100000, 1, 5],
        ['a. Training on composting', 'Office Supplies Expense', 30000, 0, 1],
        ['b. Training on potato seeds', 'Training Expenses', 50000, 0, 0],
        ['b. Training on potato seeds', 'CO: Other Structures', 1000000, 1, 5],
      ],
    )
  })

  it('puts the same general description in one PPMP entry, by UACS code when there is one', () => {
    const codes = [{ code: '5020201000', name: 'Training Expenses' }]
    expect(matchCode('Training Expense', codes)?.code).toBe('5020201000')
    const groups = ppmpGroups(linesOf(wfp()), codes)
    expect(
      groups.map((g) => [g.code, g.description, g.budget, g.lines.length, g.activities]),
    ).toEqual([
      [null, 'CO: Other Structures', 1000000, 1, 1],
      ['5020201000', 'Training Expenses', 150000, 2, 2],
      [null, 'Office Supplies Expense', 30000, 1, 1],
    ])
  })

  it('lists APP projects, obligations and payments', () => {
    const lines = linesOf(wfp())
    expect(appProjects(lines).map((p) => [p.title, p.mooe, p.co, p.reached])).toEqual([
      ['a. Training on composting', 130000, 0, [2, 1, 1, 1, 1]],
      ['b. Training on potato seeds', 50000, 1000000, [0, 0, 0, 1, 1]],
    ])
    expect(obligations(lines).map((o) => [o.payee, o.po, o.amount])).toEqual([
      ['GM Hotel', '256-1', 60000],
      ['Sissi-It Construction', '254-1475', 994961.2],
    ])
    expect(disbursements(lines).map((d) => [d.payee, d.amount, d.paid])).toEqual([
      ['GM Hotel', 60000, true],
    ])
  })

  it('reads the Savings sheet as items of their own', () => {
    let s = sheetFromTemplate('savings')
    s = pasteText(
      s,
      { r: 1, c: 0 },
      tsv([
        ['Billboard', 'a. Training on composting', 'CO: Other Structures', 40000],
        ['Urea', '', 'Agricultural and Marine Supplies Expense', 25000, 'In APP'],
      ]),
    ).sheet
    const lines = savingsLines(s, 'Savings', evalOf('Savings', s))
    expect(lines.map((l) => [l.activity, l.sub, l.budget, l.plan, l.fromSavings])).toEqual([
      ['Billboard', 'a. Training on composting', 40000, '', true],
      ['Urea', '', 25000, 'In APP', true],
    ])
  })
})
