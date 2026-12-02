import { InfoIcon } from 'lucide-react'
import { formatPeso } from '@/lib/format'
import type { Evaluator, Sheet } from '../model'
import { savingsLines } from '../reflect'
import { wfpActivities } from '../wfp'

/** Statuses after which an activity's unobligated balance can be used elsewhere. */
const DONE = /accomplish|complete|cancel/i

/**
 * Above the Savings sheet: what the WFP leaves over, and how much of it has been
 * programmed. Savings never change the WFP's own budget or totals.
 */
export function SavingsSummary({
  wfp,
  savings,
  evaluator,
}: {
  wfp: Sheet | null
  savings: Sheet
  evaluator: Evaluator
}) {
  const finished = wfp
    ? wfpActivities(wfp, 'WFP', evaluator).filter((a) => DONE.test(a.status ?? ''))
    : []
  const available = finished.reduce(
    (s, a) => s + Math.max(0, (a.budget ?? 0) - (a.obligated ?? 0)),
    0,
  )
  const items = savingsLines(savings, 'Savings', evaluator)
  const programmed = items.reduce((s, l) => s + l.budget, 0)
  const obligated = items.reduce((s, l) => s + (l.obligated || l.forObligation), 0)
  const paid = items.filter((l) => l.paid).reduce((s, l) => s + l.forDisbursement, 0)
  const tiles = [
    {
      label: 'Balances of finished WFP activities',
      value: available,
      hint: `${finished.length} accomplished or cancelled ${finished.length === 1 ? 'activity' : 'activities'}`,
    },
    { label: 'Programmed from savings', value: programmed, hint: `${items.length} items` },
    {
      label: 'Still available',
      value: available - programmed,
      hint: available - programmed < 0 ? 'More programmed than the balances' : undefined,
    },
    { label: 'Obligated · paid', value: obligated, hint: `Paid ${formatPeso(paid)}` },
  ]
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="bg-card rounded-lg border px-3 py-2">
            <p className="text-muted-foreground text-xs">{t.label}</p>
            <p className="text-lg font-semibold tabular-nums">{formatPeso(t.value)}</p>
            {t.hint && <p className="text-muted-foreground text-xs">{t.hint}</p>}
          </div>
        ))}
      </div>
      <p className="bg-muted/50 flex items-start gap-2 rounded-md border px-3 py-2 text-sm">
        <InfoIcon className="text-primary mt-0.5 size-4 shrink-0" />
        <span>
          Items paid from savings go here, not in the WFP, so the WFP’s budget and totals stay as
          approved. Their purchases and payments still appear in the PPMP, APP, ORS and DV, marked
          “From savings”. Pick the WFP item the balance comes from in <b>Source of Savings</b>.
        </span>
      </p>
    </div>
  )
}
