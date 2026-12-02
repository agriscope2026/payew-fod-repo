// The display sheets (PPMP, APP, ORS and DV registers), built from the WFP and the
// Savings. Nothing here is typed by hand: every edit in the WFP shows up the moment
// it is saved.
import type { WfpLine } from './reflect'

export interface UacsCode {
  code: string
  name: string
}

const round = (n: number) => Math.round(n * 100) / 100

/**
 * A comparable form of an object of expenditure, so "Training Expenses",
 * "training expense" and "Training  Expense" land together.
 */
export function objectKey(name: string) {
  return name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/travelling/g, 'traveling')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
    .join(' ')
}

/** The UACS code whose account title names the same object of expenditure. */
export function matchCode(name: string, codes: readonly UacsCode[]): UacsCode | null {
  const key = objectKey(name.replace(/^\s*(co|se|ps|mooe)\s*[:-]\s*/i, ''))
  if (!key) return null
  return codes.find((c) => objectKey(c.name) === key) ?? null
}

/** Where a budget line stands in procurement, from planning to the obligation. */
export const STAGES = [
  'In PPMP / APP',
  'PR prepared',
  'RFQ',
  'PO prepared',
  'For obligation',
] as const
export type Stage = (typeof STAGES)[number]

/** One budget line (object of expenditure) of an activity, with its purchases. */
export interface BudgetLine {
  key: string
  activity: string
  activityRowId: string
  phase: string
  sub: string
  object: string
  budget: number
  forObligation: number
  obligated: number
  forDisbursement: number
  disbursed: number
  /** Suppliers and PO numbers of the purchases under the line. */
  purchases: { supplier: string; po: string; particulars: string; amount: number }[]
  plan: string
  pr: boolean
  rfq: string
  poPrepared: boolean
  status: string
  fromSavings: boolean
  /** The furthest stage reached (0 to 5), for its label. */
  stage: number
  /** Which stages are ticked in the WFP, each on its own. */
  steps: boolean[]
  /** Remarks of the line-item row. */
  remarks: string
}

const inPlan = (plan: string) => /^in\b/i.test(plan) && !/not/i.test(plan)

/** Groups WFP lines into budget lines: an object of expenditure and the rows under it. */
export function budgetLines(lines: readonly WfpLine[]): BudgetLine[] {
  const out: BudgetLine[] = []
  let current: BudgetLine | null = null
  for (const l of lines) {
    const startsLine =
      !current ||
      current.activityRowId !== l.activityRowId ||
      (l.budget > 0 && l.object !== '') ||
      current.object !== l.object
    if (startsLine) {
      current = {
        key: l.rowId,
        activity: l.activity,
        activityRowId: l.activityRowId,
        phase: l.phase,
        sub: l.sub,
        object: l.object,
        budget: 0,
        forObligation: 0,
        obligated: 0,
        forDisbursement: 0,
        disbursed: 0,
        purchases: [],
        plan: '',
        pr: false,
        rfq: '',
        poPrepared: false,
        status: l.status,
        fromSavings: !!l.fromSavings,
        stage: 0,
        steps: [],
        remarks: l.remarks,
      }
      out.push(current)
    }
    const b = current!
    b.budget += l.budget
    b.forObligation += l.forObligation
    b.obligated += l.obligated
    b.forDisbursement += l.forDisbursement
    if (l.paid) b.disbursed += l.forDisbursement
    if (l.supplier || l.po)
      b.purchases.push({
        supplier: l.supplier,
        po: l.po,
        particulars: l.particulars,
        amount: l.forObligation || l.obligated,
      })
    b.plan ||= l.plan
    b.pr ||= l.pr
    b.rfq ||= l.rfq
    b.poPrepared ||= l.poPrepared
    b.sub ||= l.sub
  }
  for (const b of out) {
    b.budget = round(b.budget)
    b.forObligation = round(b.forObligation)
    b.obligated = round(b.obligated)
    b.forDisbursement = round(b.forDisbursement)
    b.disbursed = round(b.disbursed)
    const done = [
      inPlan(b.plan),
      b.pr,
      b.rfq !== '' && !/^preparing$/i.test(b.rfq),
      b.poPrepared || b.purchases.some((p) => p.po),
      b.obligated > 0 || b.forObligation > 0,
    ]
    // Only what the WFP shows: a later step does not tick the earlier ones.
    b.steps = done
    b.stage = done.lastIndexOf(true) + 1
  }
  // Rows with neither money nor a purchase are headings, not budget lines.
  return out.filter((b) => b.budget > 0 || b.purchases.length > 0 || b.obligated > 0)
}

export interface PpmpGroup {
  key: string
  code: string | null
  description: string
  budget: number
  obligated: number
  disbursed: number
  lines: BudgetLine[]
  activities: number
  fromSavings: number
}

/**
 * The PPMP: one entry per general description (object of expenditure, by UACS code
 * when it has one), with every budget line that falls under it.
 */
export function ppmpGroups(lines: readonly WfpLine[], codes: readonly UacsCode[] = []) {
  const groups = new Map<string, PpmpGroup & { names: Map<string, number> }>()
  for (const b of budgetLines(lines)) {
    if (!b.object) continue
    const code = matchCode(b.object, codes)
    const key = code ? `code:${code.code}` : `name:${objectKey(b.object)}`
    let g = groups.get(key)
    if (!g) {
      g = {
        key,
        code: code?.code ?? null,
        description: code?.name ?? b.object,
        budget: 0,
        obligated: 0,
        disbursed: 0,
        lines: [],
        activities: 0,
        fromSavings: 0,
        names: new Map(),
      }
      groups.set(key, g)
    }
    g.budget += b.budget
    g.obligated += b.obligated
    g.disbursed += b.disbursed
    g.lines.push(b)
    if (b.fromSavings) g.fromSavings++
    g.names.set(b.object, (g.names.get(b.object) ?? 0) + 1)
  }
  return [...groups.values()]
    .map(({ names, ...g }) => ({
      ...g,
      // Without a UACS code, the spelling used most often names the group.
      description: g.code ? g.description : [...names].sort((a, b) => b[1] - a[1])[0][0],
      budget: round(g.budget),
      obligated: round(g.obligated),
      disbursed: round(g.disbursed),
      activities: new Set(g.lines.map((l) => l.activityRowId)).size,
    }))
    .sort((a, b) => b.budget - a.budget)
}

export interface AppProject {
  key: string
  title: string
  phase: string
  status: string
  mooe: number
  co: number
  obligated: number
  lines: BudgetLine[]
  fromSavings: boolean
  /** Budget lines with each stage ticked. */
  reached: number[]
}

export const isCapitalOutlay = (object: string) => /^\s*co\b|capital outlay/i.test(object)

/** The APP: one procurement project per activity, split into MOOE and capital outlay. */
export function appProjects(lines: readonly WfpLine[]): AppProject[] {
  const byActivity = new Map<string, AppProject>()
  for (const b of budgetLines(lines)) {
    let p = byActivity.get(b.activityRowId)
    if (!p) {
      p = {
        key: b.activityRowId,
        title: b.activity,
        phase: b.phase,
        status: b.status,
        mooe: 0,
        co: 0,
        obligated: 0,
        lines: [],
        fromSavings: b.fromSavings,
        reached: STAGES.map(() => 0),
      }
      byActivity.set(b.activityRowId, p)
    }
    if (isCapitalOutlay(b.object)) p.co += b.budget
    else p.mooe += b.budget
    p.obligated += b.obligated
    p.lines.push(b)
    b.steps.forEach((done, i) => {
      if (done) p.reached[i]++
    })
  }
  return [...byActivity.values()].map((p) => ({
    ...p,
    mooe: round(p.mooe),
    co: round(p.co),
    obligated: round(p.obligated),
  }))
}

export interface Obligation {
  key: string
  payee: string
  po: string
  particulars: string
  activity: string
  object: string
  amount: number
  fromSavings: boolean
  remarks: string
}

/** The ORS register: purchases with a supplier or PO and an amount. */
export function obligations(lines: readonly WfpLine[]): Obligation[] {
  return lines
    .filter((l) => (l.supplier || l.po) && (l.forObligation > 0 || l.obligated > 0))
    .map((l) => ({
      key: l.rowId,
      payee: l.supplier,
      po: l.po,
      particulars: l.particulars,
      activity: l.activity,
      object: l.object,
      amount: l.forObligation || l.obligated,
      fromSavings: !!l.fromSavings,
      remarks: l.remarks,
    }))
}

export interface Disbursement {
  key: string
  payee: string
  particulars: string
  activity: string
  amount: number
  paid: boolean
  fromSavings: boolean
  remarks: string
}

/** The DV register: amounts for disbursement, paid or still to pay. */
export function disbursements(lines: readonly WfpLine[]): Disbursement[] {
  return lines
    .filter((l) => l.forDisbursement > 0)
    .map((l) => ({
      key: l.rowId,
      payee: l.supplier,
      particulars: l.particulars || l.object,
      activity: l.activity,
      amount: l.forDisbursement,
      paid: l.paid,
      fromSavings: !!l.fromSavings,
      remarks: l.remarks,
    }))
}
