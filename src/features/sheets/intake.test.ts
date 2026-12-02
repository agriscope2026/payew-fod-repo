import { describe, expect, it } from 'vitest'
import { buildFromUpload, checkUpload } from './intake'
import { blankSheet, createEvaluator, pasteText, typeInto, type Sheet } from './model'
import { sheetFromTemplate, templateHeaders } from './templates'
import { wfpActivities } from './wfp'
import { buildXlsx, readSpreadsheet } from './xlsx-io'

const evalOf = (name: string, sheet: Sheet) => createEvaluator({ sheets: new Map([[name, sheet]]) })
const tsv = (rows: (string | number)[][]) => rows.map((r) => r.join('\t')).join('\n')

describe('accepting uploads', () => {
  it('accepts a downloaded template that was filled in, and rebuilds it in the template', async () => {
    let filled = sheetFromTemplate('WFP')
    filled = pasteText(
      filled,
      { r: 5, c: 0 },
      tsv([
        ['Phase 2'],
        [
          '',
          'Training on composting',
          '',
          'Training',
          2,
          'Training Expense',
          100000,
          '',
          '',
          '',
          '',
          100000,
          90000,
        ],
      ]),
    ).sheet
    filled = typeInto(filled, 6, 17, '40000')
    filled = typeInto(filled, 6, 18, 'TRUE')
    filled = typeInto(filled, 6, 20, 'Ongoing')
    const file = await buildXlsx({
      sheet: filled,
      sheetName: 'WFP',
      evaluator: evalOf('WFP', filled),
      title: 'FY 2026 Work and Financial Plan',
      subtitle: 'AMIA',
      fileName: 'x.xlsx',
    })
    const [tab] = await readSpreadsheet(file, 'x.xlsx')
    const ev = evalOf(tab.name, tab.sheet)
    const check = checkUpload('WFP', tab.sheet, tab.name, ev)
    expect(check.kind).toBe('template')
    if (check.kind !== 'template') return
    const out = buildFromUpload('WFP', tab.sheet, tab.name, ev, check)
    const acts = wfpActivities(out, 'WFP', evalOf('WFP', out))
    expect(
      acts.map((a) => [a.title, a.phase, a.target, a.budget, a.obligated, a.disbursed, a.status]),
    ).toEqual([['Training on composting', 'Phase 2', 2, 100000, 90000, 40000, 'Ongoing']])
    // The template's own total row and formulas are back.
    expect(evalOf('WFP', out).value('WFP', 2, 6)).toBe(100000)
  })

  it('accepts the columns in another order and ignores extra ones', () => {
    const headers = templateHeaders('allotments')
    const shuffled = ['Extra', ...[...headers].reverse()]
    const amount = shuffled.indexOf('Amount')
    const row = shuffled.map((_, i) =>
      i === amount ? 5000 : i === shuffled.indexOf('Kind') ? 'SARO' : '',
    )
    const s = pasteText(
      blankSheet(6, shuffled.length),
      { r: 0, c: 0 },
      tsv([shuffled, row, ['TOTAL']]),
    ).sheet
    const ev = evalOf('A', s)
    const check = checkUpload('allotments', s, 'A', ev)
    expect(check.kind).toBe('template')
    if (check.kind !== 'template') return
    const out = evalOf('Allotments', buildFromUpload('allotments', s, 'A', ev, check))
    expect([out.value('Allotments', 1, 2), out.value('Allotments', 1, 6)]).toEqual(['SARO', 5000])
  })

  it('refuses a tab without the template columns and says what is missing', () => {
    const s = pasteText(
      blankSheet(4, 4),
      { r: 0, c: 0 },
      tsv([
        ['Date', 'Amount', 'Notes'],
        ['x', 1, 'y'],
      ]),
    ).sheet
    const check = checkUpload('allotments', s, 'A', evalOf('A', s))
    expect(check.kind).toBe('mismatch')
    if (check.kind === 'mismatch') expect(check.missing).toContain('SARO / SAA No.')
    expect(checkUpload('WFP', s, 'A', evalOf('A', s)).kind).toBe('mismatch')
  })

  it('keeps the text of links whose text is formatted, instead of "[object Object]"', async () => {
    const ExcelJS = (await import('exceljs')).default
    const wb = new ExcelJS.Workbook()
    const ws = wb.addWorksheet('Sheet1')
    ws.getCell('A1').value = {
      text: { richText: [{ text: 'Crisante ' }, { text: 'et.al', font: { underline: true } }] },
      hyperlink: 'http://et.al/',
    } as never
    ws.getCell('A2').value = { text: 'Plain link', hyperlink: 'https://da.gov.ph' }
    const file = (await wb.xlsx.writeBuffer()) as ArrayBuffer
    const [tab] = await readSpreadsheet(file, 'x.xlsx')
    const ev = evalOf(tab.name, tab.sheet)
    expect([ev.value(tab.name, 0, 0), ev.value(tab.name, 1, 0)]).toEqual([
      'Crisante et.al',
      'Plain link',
    ])
  })

  it('keeps formulas between the WFP and Savings tabs live in the exported workbook', async () => {
    let savings = sheetFromTemplate('savings')
    savings = pasteText(savings, { r: 1, c: 0 }, tsv([['Billboard', '', '', 40000]])).sheet
    let wfp = sheetFromTemplate('WFP')
    wfp = typeInto(wfp, 5, 1, '=SUM(Savings!D2:D3)')
    wfp = typeInto(wfp, 5, 2, '=ORS!H2')
    const ev = createEvaluator({
      sheets: new Map([
        ['WFP', wfp],
        ['Savings', savings],
      ]),
    })
    const file = await buildXlsx({
      sheet: wfp,
      sheetName: 'WFP',
      evaluator: ev,
      title: 'WFP',
      subtitle: 'AMIA',
      fileName: 'x.xlsx',
      more: [
        { sheet: savings, sheetName: 'Savings', evaluator: ev, title: 'Savings', subtitle: '' },
      ],
    })
    const ExcelJS = (await import('exceljs')).default
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(file)
    const cell = wb.getWorksheet('WFP')!.getCell(5 + 1 + 7, 2)
    expect((cell.value as { formula: string }).formula).toBe('SUM(Savings!D9:D10)')
    // A sheet that is not in the workbook can only be written as its value.
    const outside = wb.getWorksheet('WFP')!.getCell(5 + 1 + 7, 3).value as { formula?: string }
    expect(outside?.formula).toBeUndefined()
  })
})
