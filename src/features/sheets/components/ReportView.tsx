import {
  DownloadIcon,
  EyeIcon,
  FileTextIcon,
  LayoutGridIcon,
  PencilIcon,
  PiggyBankIcon,
  SearchIcon,
} from 'lucide-react'
import { useMemo, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useMasterList } from '@/features/settings/master-lists/api'
import { formatDate, formatPeso } from '@/lib/format'
import { errorMessage } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import type { FiscalYearRow } from '@/types/database'
import { useAuth } from '@/features/auth/auth-context'
import { canWriteProgram } from '@/features/auth/permissions'
import { useFinanceSheets } from '../api'
import {
  appProjects,
  disbursements,
  obligations,
  ppmpGroups,
  STAGES,
  type AppProject,
  type BudgetLine,
  type Disbursement,
  type Obligation,
  type PpmpGroup,
  type UacsCode,
} from '../derive'
import { createEvaluator, SHEET_NAME, SHEET_TITLE, type Sheet, type SheetKind } from '../model'
import { reflectInto, reflectItems, savingsLines, wfpLines, type ReflectKind } from '../reflect'
import { sheetFromTemplate } from '../templates'
import { downloadXlsx } from '../xlsx-io'
import { DocumentView } from './DocumentView'
import { CardAmount, CardHeading } from './CardHeading'
import { DetailDialog, Facts, RemarksField, type RemarkTarget } from './ReportDialogs'

const pct = (part: number, whole: number) =>
  whole > 0 ? Math.max(0, Math.min(100, (part / whole) * 100)) : 0
const GRID = 'grid gap-3 md:grid-cols-2 2xl:grid-cols-3'
const CARD =
  'bg-card hover:border-primary/60 focus-visible:ring-ring flex cursor-pointer flex-col gap-2 rounded-lg border p-3 text-left shadow-xs transition-colors outline-none hover:shadow-md focus-visible:ring-2'

/** Makes a card open its dialog on click, Enter or Space. */
const opens = (open: () => void, label: string) => ({
  role: 'button' as const,
  tabIndex: 0,
  'aria-label': label,
  onClick: open,
  onKeyDown: (e: ReactKeyboardEvent) => {
    if (e.target !== e.currentTarget) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      open()
    }
  },
})

/** A short remarks line on a card. */
const RemarkLine = ({ text }: { text?: string }) =>
  text ? (
    <p className="text-muted-foreground line-clamp-2 border-l-2 pl-2 text-xs italic">{text}</p>
  ) : null

type Detail =
  | { kind: 'ppmp'; item: PpmpGroup }
  | { kind: 'app'; item: AppProject }
  | { kind: 'ors'; item: Obligation }
  | { kind: 'dv'; item: Disbursement }

/**
 * PPMP, APP, ORS and DV registers: built from the WFP (and the Savings), shown as
 * cards or as a document. Nothing is typed here; the WFP is the working file.
 */
export function ReportView({
  kind,
  wfp,
  savings,
  others,
  program,
  fiscalYear,
  sheetIds = {},
  canEdit = false,
}: {
  kind: ReflectKind
  wfp: Sheet | null
  savings: Sheet | null
  others: Map<string, Sheet>
  program: { id: string; code: string; name: string }
  fiscalYear: FiscalYearRow
  /** Where remarks are written: the WFP and Savings sheets. */
  sheetIds?: { WFP?: string; savings?: string }
  canEdit?: boolean
}) {
  const [view, setView] = useState<'cards' | 'document'>('cards')
  const [detail, setDetail] = useState<Detail | null>(null)
  const [search, setSearch] = useState('')
  const { data: uacs = [] } = useMasterList('uacs_codes')
  const codes = useMemo<UacsCode[]>(
    () =>
      (uacs as unknown as { code: string; name: string }[]).map((u) => ({
        code: u.code,
        name: u.name,
      })),
    [uacs],
  )

  const evaluator = useMemo(() => createEvaluator({ sheets: others }), [others])
  const lines = useMemo(
    () => [
      ...(wfp ? wfpLines(wfp, SHEET_NAME.WFP, evaluator) : []),
      ...(savings ? savingsLines(savings, SHEET_NAME.savings, evaluator) : []),
    ],
    [wfp, savings, evaluator],
  )
  // Only the list this tab shows, built once per change of the WFP or Savings.
  const built = useMemo(
    () => ({
      ppmp: kind === 'PPMP' ? ppmpGroups(lines, codes) : [],
      app: kind === 'APP' ? appProjects(lines) : [],
      ors: kind === 'obligations' ? obligations(lines) : [],
      dv: kind === 'disbursements' ? disbursements(lines) : [],
    }),
    [kind, lines, codes],
  )
  // Each WFP / Savings row, for its remarks.
  const rows = useMemo(() => new Map(lines.map((l) => [l.rowId, l])), [lines])
  const target = (rowId: string): RemarkTarget | null => {
    const l = rows.get(rowId)
    return l ? { rowId, fromSavings: !!l.fromSavings, remarks: l.remarks } : null
  }
  const remarks = (t: RemarkTarget | null, label?: string, compact?: boolean) =>
    t ? (
      <RemarksField
        key={`${t.rowId}:${t.remarks}`}
        target={t}
        sheetIds={sheetIds}
        canEdit={canEdit}
        label={label}
        compact={compact}
      />
    ) : null

  // The same rows as a table in the sheet's template, for the document and the export.
  const table = useMemo(() => {
    const items = reflectItems(kind, lines, codes)
    const filled = reflectInto(kind, sheetFromTemplate(kind, items.length), items)
    const sheet = filled?.sheet ?? sheetFromTemplate(kind)
    return {
      sheet,
      evaluator: createEvaluator({ sheets: new Map([[SHEET_NAME[kind], sheet]]) }),
    }
  }, [kind, lines, codes])

  const name = SHEET_NAME[kind]
  const heading = `${fiscalYear.label} ${SHEET_TITLE[kind]}`
  const subheading = `${program.code} — ${program.name} · from the WFP as of ${formatDate(new Date().toISOString())}`
  const exportFile = () =>
    downloadXlsx({
      sheet: table.sheet,
      sheetName: name,
      evaluator: table.evaluator,
      title: heading,
      subtitle: subheading,
      fileName: `PAYEW-${program.code}-${name}-${fiscalYear.label}.xlsx`.replace(/\s+/g, '-'),
    }).catch((e) => toast.error(errorMessage(e, 'The file could not be created.')))

  const q = search.trim().toLowerCase()
  const has = (...parts: (string | null | undefined)[]) =>
    !q || parts.filter(Boolean).join(' ').toLowerCase().includes(q)

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium">{SHEET_TITLE[kind]}</span>
        <div className="bg-card inline-flex rounded-md border p-0.5" role="group" aria-label="View">
          {(
            [
              ['cards', 'Cards', LayoutGridIcon],
              ['document', 'Document', FileTextIcon],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              aria-pressed={view === value}
              onClick={() => setView(value)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs',
                view === value ? 'bg-primary text-primary-foreground' : 'hover:bg-accent',
              )}
            >
              <Icon className="size-3.5" /> {label}
            </button>
          ))}
        </div>
        <Badge variant="outline" className="gap-1">
          <EyeIcon className="size-3" /> View only · built from the WFP
          {savings ? ' and Savings' : ''}
        </Badge>
        <div className="ml-auto flex items-center gap-1.5">
          <Button size="sm" variant="outline" asChild>
            <Link to="/finance">
              <PencilIcon /> Edit in the WFP
            </Link>
          </Button>
          <Button size="sm" variant="outline" onClick={() => void exportFile()}>
            <DownloadIcon /> Export
          </Button>
        </div>
      </div>

      {!wfp ? (
        <EmptyState
          icon={FileTextIcon}
          title="No WFP yet"
          description={`The ${name} is built from the WFP. Start the WFP and its rows appear here.`}
        />
      ) : view === 'document' ? (
        <DocumentView
          sheet={table.sheet}
          sheetName={name}
          kind={kind}
          evaluator={table.evaluator}
          heading={heading}
          subheading={subheading}
        />
      ) : (
        <>
          <div className="relative w-full sm:w-72">
            <SearchIcon className="text-muted-foreground absolute top-2.5 left-2.5 size-4" />
            <Input
              aria-label="Search"
              placeholder="Search…"
              className="pl-8"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {kind === 'PPMP' && (
            <PpmpCards
              groups={built.ppmp.filter((g) =>
                has(
                  g.code,
                  g.description,
                  ...g.lines.flatMap((l) => [
                    l.activity,
                    l.sub,
                    ...l.purchases.map((p) => p.supplier),
                  ]),
                ),
              )}
              all={built.ppmp}
              onOpen={(item) => setDetail({ kind: 'ppmp', item })}
            />
          )}
          {kind === 'APP' && (
            <AppCards
              projects={built.app.filter((p) => has(p.title, p.phase))}
              remarksOf={(rowId) => rows.get(rowId)?.remarks ?? ''}
              onOpen={(item) => setDetail({ kind: 'app', item })}
            />
          )}
          {kind === 'obligations' && (
            <OrsCards
              items={built.ors.filter((o) =>
                has(o.payee, o.po, o.particulars, o.activity, o.object, o.remarks),
              )}
              onOpen={(item) => setDetail({ kind: 'ors', item })}
            />
          )}
          {kind === 'disbursements' && (
            <DvCards
              items={built.dv.filter((d) => has(d.payee, d.particulars, d.activity, d.remarks))}
              onOpen={(item) => setDetail({ kind: 'dv', item })}
            />
          )}
        </>
      )}

      {detail?.kind === 'ppmp' && (
        <DetailDialog
          eyebrow={<span className="font-mono">{detail.item.code ?? 'No UACS code'}</span>}
          title={detail.item.description}
          description="General description in the PPMP, with every budget line that falls under it."
          onClose={() => setDetail(null)}
        >
          <Facts
            items={[
              ['Estimated budget', formatPeso(detail.item.budget)],
              [
                'For obligation',
                formatPeso(detail.item.lines.reduce((s, l) => s + l.forObligation, 0)),
              ],
              ['Paid', formatPeso(detail.item.disbursed)],
              ['Activities', String(detail.item.activities)],
              ['Budget lines', String(detail.item.lines.length)],
              [
                'From savings',
                detail.item.fromSavings ? `${detail.item.fromSavings} lines` : 'None',
              ],
            ]}
          />
          <BudgetLines
            lines={detail.item.lines}
            show="activity"
            remarks={(l) => remarks(target(l.key), 'Remarks', true)}
          />
        </DetailDialog>
      )}
      {detail?.kind === 'app' && (
        <DetailDialog
          eyebrow={detail.item.phase}
          title={detail.item.title}
          description={`Procurement project in the APP · from the ${detail.item.fromSavings ? 'Savings' : 'WFP'}`}
          onClose={() => setDetail(null)}
        >
          <Facts
            items={[
              ['MOOE', formatPeso(detail.item.mooe)],
              ['Capital outlay', formatPeso(detail.item.co)],
              ['Total', formatPeso(detail.item.mooe + detail.item.co)],
              [
                'For obligation',
                formatPeso(detail.item.lines.reduce((sum, l) => sum + l.forObligation, 0)),
              ],
              ['Total obligation', formatPeso(detail.item.obligated)],
              ['Status', detail.item.status],
            ]}
          />
          <StageSummary project={detail.item} />
          {remarks(target(detail.item.key), 'Remarks for this activity')}
          <BudgetLines
            lines={detail.item.lines}
            show="object"
            remarks={(l) =>
              l.key === detail.item.key ? null : remarks(target(l.key), 'Remarks', true)
            }
          />
        </DetailDialog>
      )}
      {detail?.kind === 'ors' && (
        <DetailDialog
          eyebrow={detail.item.po ? `PO ${detail.item.po}` : 'No PO number yet'}
          title={detail.item.payee || 'No supplier yet'}
          description="Obligation in the ORS register, from the purchase in the WFP."
          onClose={() => setDetail(null)}
        >
          <Facts
            items={[
              ['Amount', formatPeso(detail.item.amount)],
              ['PO No.', detail.item.po],
              ['Object of expenditure', detail.item.object],
              ['Activity', detail.item.activity],
              ['Particulars', detail.item.particulars],
              ['Source', detail.item.fromSavings ? 'Savings' : 'WFP'],
            ]}
          />
          {remarks(target(detail.item.key))}
        </DetailDialog>
      )}
      {detail?.kind === 'dv' && (
        <DetailDialog
          eyebrow={detail.item.paid ? 'Paid' : 'Not yet paid'}
          title={detail.item.payee || 'No payee yet'}
          description="Payment in the DV register, from the amount for disbursement in the WFP."
          onClose={() => setDetail(null)}
        >
          <Facts
            items={[
              ['Amount', formatPeso(detail.item.amount)],
              ['Status', detail.item.paid ? 'Paid' : 'Not yet paid'],
              ['Activity', detail.item.activity],
              ['Particulars', detail.item.particulars],
              ['Source', detail.item.fromSavings ? 'Savings' : 'WFP'],
            ]}
          />
          {remarks(target(detail.item.key))}
        </DetailDialog>
      )}
    </div>
  )
}

/** Budget lines in full, inside a dialog. */
function BudgetLines({
  lines,
  remarks,
  show,
}: {
  lines: BudgetLine[]
  remarks: (line: BudgetLine) => ReactNode
  /** What the line is named by: its activity (PPMP) or its object of expenditure (APP). */
  show: 'activity' | 'object'
}) {
  return (
    <section className="space-y-2">
      <h4 className="text-sm font-semibold">Budget lines</h4>
      <ul className="divide-y rounded-lg border">
        {lines.map((l) => (
          <li key={l.key} className="space-y-1.5 p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <div className="min-w-0">
                <p className="text-sm font-medium">
                  {show === 'activity' ? l.activity : l.object || 'No object of expenditure'}
                </p>
                {l.sub && <p className="text-muted-foreground text-xs">Under {l.sub}</p>}
              </div>
              <span className="text-sm font-semibold tabular-nums">{formatPeso(l.budget)}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <Stages stage={l.stage} steps={l.steps} />
              {l.plan && <span className="text-muted-foreground">{l.plan}</span>}
              {l.pr && <span className="text-muted-foreground">PR prepared</span>}
              {l.rfq && <span className="text-muted-foreground">RFQ: {l.rfq}</span>}
              {l.poPrepared && <span className="text-muted-foreground">PO prepared</span>}
              {l.forObligation > 0 && (
                <span className="text-muted-foreground">
                  For obligation {formatPeso(l.forObligation)}
                </span>
              )}
              {l.obligated > 0 && (
                <span className="text-muted-foreground">
                  Total obligation {formatPeso(l.obligated)}
                </span>
              )}
              {l.fromSavings && <SavingsBadge />}
            </div>
            {l.purchases.length > 0 && (
              <table className="w-full text-xs">
                <thead className="text-muted-foreground">
                  <tr className="[&_th]:py-1 [&_th]:text-left [&_th]:font-medium">
                    <th>Supplier</th>
                    <th>PO No.</th>
                    <th>Particulars</th>
                    <th className="!text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {l.purchases.map((p, i) => (
                    <tr key={i} className="border-t align-top [&_td]:py-1 [&_td]:pr-2">
                      <td>{p.supplier || '—'}</td>
                      <td className="font-mono">{p.po || '—'}</td>
                      <td>{p.particulars || '—'}</td>
                      <td className="text-right tabular-nums">
                        {p.amount > 0 ? formatPeso(p.amount) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {remarks(l)}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** How many budget lines of a project reached each procurement step. */
function StageSummary({ project }: { project: AppProject }) {
  return (
    <ol className="grid grid-cols-5 gap-2 rounded-lg border p-3">
      {STAGES.map((s, i) => (
        <li key={s} className="text-center">
          <div className="bg-muted h-2 overflow-hidden rounded-full">
            <div
              className="bg-viz-mid h-full rounded-full"
              style={{ width: `${pct(project.reached[i], project.lines.length)}%` }}
            />
          </div>
          <p className="text-muted-foreground mt-1 text-xs leading-tight">{s}</p>
          <p className="text-sm font-semibold tabular-nums">
            {project.reached[i]}/{project.lines.length}
          </p>
        </li>
      ))}
    </ol>
  )
}

function Tiles({ items }: { items: { label: string; value: string; hint?: string }[] }) {
  return (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      {items.map((t) => (
        <div key={t.label} className="bg-card rounded-lg border px-3 py-2">
          <p className="text-muted-foreground text-xs">{t.label}</p>
          <p className="text-lg font-semibold tabular-nums">{t.value}</p>
          {t.hint && <p className="text-muted-foreground text-xs">{t.hint}</p>}
        </div>
      ))}
    </div>
  )
}

function Meter({ label, value, of }: { label: string; value: number; of: number }) {
  const share = pct(value, of)
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="tabular-nums">
          {formatPeso(value)}{' '}
          <span className="text-muted-foreground">{of > 0 ? `${share.toFixed(0)}%` : ''}</span>
        </span>
      </div>
      <div
        className="bg-muted mt-1 h-1.5 overflow-hidden rounded-full"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(share)}
      >
        <div className="bg-viz-mid h-full rounded-full" style={{ width: `${share}%` }} />
      </div>
    </div>
  )
}

/** Five steps from the plan to the obligation, each filled when the WFP shows it. */
function Stages({ stage, steps }: { stage: number; steps: boolean[] }) {
  const label = stage === 0 ? 'Not started' : STAGES[stage - 1]
  return (
    <span className="inline-flex items-center gap-1.5" title={`Procurement: ${label}`}>
      <span className="flex gap-0.5" aria-hidden>
        {STAGES.map((s, i) => (
          <span
            key={s}
            className={cn('h-1.5 w-3 rounded-full', steps[i] ? 'bg-viz-mid' : 'bg-muted')}
          />
        ))}
      </span>
      <span className="text-muted-foreground text-[11px]">{label}</span>
    </span>
  )
}

const SavingsBadge = () => (
  <Badge variant="outline" className="border-gold/60 gap-1">
    <PiggyBankIcon className="size-3" /> From savings
  </Badge>
)

function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="text-muted-foreground rounded-md border border-dashed px-3 py-8 text-center text-sm">
      {children}
    </p>
  )
}

function PpmpCards({
  groups,
  all,
  onOpen,
}: {
  groups: PpmpGroup[]
  all: PpmpGroup[]
  onOpen: (group: PpmpGroup) => void
}) {
  const budget = all.reduce((s, g) => s + g.budget, 0)
  const committed = (g: PpmpGroup) => g.lines.reduce((s, l) => s + l.forObligation, 0)
  return (
    <div className="space-y-3">
      <Tiles
        items={[
          { label: 'Estimated budget', value: formatPeso(budget) },
          { label: 'General descriptions', value: String(all.length) },
          {
            label: 'Budget lines',
            value: String(all.reduce((s, g) => s + g.lines.length, 0)),
          },
          {
            label: 'With a UACS code',
            value: `${all.filter((g) => g.code).length} of ${all.length}`,
            hint: 'Codes come from Settings → UACS Object Codes',
          },
        ]}
      />
      {groups.length === 0 ? (
        <Empty>No budget lines match.</Empty>
      ) : (
        <div className={GRID}>
          {groups.map((g) => (
            <article
              key={g.key}
              className={CARD}
              {...opens(() => onOpen(g), `Open ${g.description}`)}
            >
              <CardHeading
                kicker={
                  <>
                    General description
                    <span className="text-muted-foreground font-mono font-normal normal-case">
                      · {g.code ? `UACS ${g.code}` : 'no UACS code'}
                    </span>
                  </>
                }
                title={g.description}
                subtitle={`Used by ${g.activities} ${g.activities === 1 ? 'activity' : 'activities'} · ${g.lines.length} budget ${g.lines.length === 1 ? 'line' : 'lines'}`}
                aside={<CardAmount label="Estimated budget" value={formatPeso(g.budget)} />}
              />
              {g.fromSavings > 0 && (
                <div>
                  <SavingsBadge />
                </div>
              )}
              <Meter label="For obligation" value={committed(g)} of={g.budget} />
              <LineList lines={g.lines} />
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

/** The budget lines inside a card; long lists open on request. */
function LineList({ lines }: { lines: BudgetLine[] }) {
  const [open, setOpen] = useState(false)
  const shown = open ? lines : lines.slice(0, 4)
  return (
    <div className="border-t pt-2">
      <ul className="space-y-2">
        {shown.map((l) => (
          <li key={l.key} className="text-xs">
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0">
                <span className="font-medium">{l.activity}</span>
                {l.sub && <span className="text-muted-foreground"> › {l.sub}</span>}
              </p>
              <span className="shrink-0 tabular-nums">{formatPeso(l.budget)}</span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
              <Stages stage={l.stage} steps={l.steps} />
              {l.plan && <span className="text-muted-foreground">{l.plan}</span>}
              {l.rfq && <span className="text-muted-foreground">RFQ: {l.rfq}</span>}
            </div>
            {l.purchases.length > 0 && (
              <ul className="text-muted-foreground mt-0.5 space-y-0.5 pl-2">
                {l.purchases.map((p, i) => (
                  <li key={i} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate">
                      {[p.supplier, p.po && `PO ${p.po}`, p.particulars]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    {p.amount > 0 && (
                      <span className="shrink-0 tabular-nums">{formatPeso(p.amount)}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      {lines.length > 4 && (
        <button
          type="button"
          className="text-primary mt-2 text-xs font-medium hover:underline"
          onClick={(e) => {
            e.stopPropagation()
            setOpen(!open)
          }}
        >
          {open ? 'Show fewer' : `Show all ${lines.length} items`}
        </button>
      )}
    </div>
  )
}

function AppCards({
  projects,
  remarksOf,
  onOpen,
}: {
  projects: AppProject[]
  remarksOf: (rowId: string) => string
  onOpen: (project: AppProject) => void
}) {
  const total = projects.reduce((s, p) => s + p.mooe + p.co, 0)
  const lineCount = projects.reduce((s, p) => s + p.lines.length, 0)
  const reached = STAGES.map((_, i) => projects.reduce((s, p) => s + p.reached[i], 0))
  return (
    <div className="space-y-3">
      <Tiles
        items={[
          { label: 'Procurement projects', value: String(projects.length) },
          { label: 'Total (MOOE + CO)', value: formatPeso(total) },
          { label: 'Items with a PR', value: `${reached[1]} of ${lineCount}` },
          { label: 'Items for obligation', value: `${reached[4]} of ${lineCount}` },
        ]}
      />
      {projects.length === 0 ? (
        <Empty>No procurement projects match.</Empty>
      ) : (
        <div className={GRID}>
          {projects.map((p) => (
            <article key={p.key} className={CARD} {...opens(() => onOpen(p), `Open ${p.title}`)}>
              <CardHeading
                kicker="Procurement project"
                title={p.title}
                subtitle={p.phase}
                aside={p.status && <Badge variant="outline">{p.status}</Badge>}
              />
              {p.fromSavings && (
                <div>
                  <SavingsBadge />
                </div>
              )}
              <dl className="grid grid-cols-3 gap-2 text-center">
                {(
                  [
                    ['MOOE', p.mooe],
                    ['CO', p.co],
                    ['Total', p.mooe + p.co],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="bg-muted/50 rounded px-1 py-1">
                    <dt className="text-muted-foreground text-[11px]">{label}</dt>
                    <dd className="text-sm font-medium tabular-nums">{formatPeso(value)}</dd>
                  </div>
                ))}
              </dl>
              <div className="space-y-1">
                <p className="text-muted-foreground text-xs">
                  Procurement of {p.lines.length} {p.lines.length === 1 ? 'item' : 'items'}
                </p>
                <ol className="grid grid-cols-5 gap-1">
                  {STAGES.map((s, i) => (
                    <li key={s} className="text-center">
                      <div className="bg-muted h-1.5 overflow-hidden rounded-full">
                        <div
                          className="bg-viz-mid h-full rounded-full"
                          style={{ width: `${pct(p.reached[i], p.lines.length)}%` }}
                        />
                      </div>
                      <p className="text-muted-foreground mt-0.5 text-[10px] leading-tight">{s}</p>
                      <p className="text-xs font-medium tabular-nums">
                        {p.reached[i]}/{p.lines.length}
                      </p>
                    </li>
                  ))}
                </ol>
              </div>
              <RemarkLine text={remarksOf(p.key)} />
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

/** Cards grouped under their activity. */
function ByActivity<T extends { key: string; activity: string }>({
  items,
  render,
}: {
  items: T[]
  render: (item: T) => ReactNode
}) {
  const groups: { activity: string; items: T[] }[] = []
  for (const item of items) {
    const last = groups[groups.length - 1]
    if (last?.activity === item.activity) last.items.push(item)
    else groups.push({ activity: item.activity, items: [item] })
  }
  return (
    <div className="space-y-4">
      {groups.map((g, i) => (
        <section key={`${g.activity}-${i}`} className="space-y-2">
          <h3 className="flex items-baseline gap-2 border-b pb-1">
            <span className="text-muted-foreground text-[11px] font-semibold tracking-wide uppercase">
              Activity
            </span>
            <span className="text-sm font-semibold">{g.activity}</span>
            <span className="text-muted-foreground ml-auto text-xs">
              {g.items.length} {g.items.length === 1 ? 'item' : 'items'}
            </span>
          </h3>
          <div className={GRID}>{g.items.map(render)}</div>
        </section>
      ))}
    </div>
  )
}

function OrsCards({ items, onOpen }: { items: Obligation[]; onOpen: (item: Obligation) => void }) {
  const total = items.reduce((s, o) => s + o.amount, 0)
  return (
    <div className="space-y-3">
      <Tiles
        items={[
          { label: 'Obligations', value: String(items.length) },
          { label: 'Amount', value: formatPeso(total) },
          {
            label: 'Suppliers',
            value: String(new Set(items.map((o) => o.payee.toLowerCase()).filter(Boolean)).size),
          },
          {
            label: 'From savings',
            value: formatPeso(items.filter((o) => o.fromSavings).reduce((s, o) => s + o.amount, 0)),
          },
        ]}
      />
      {items.length === 0 ? (
        <Empty>No purchases with a supplier or PO in the WFP yet.</Empty>
      ) : (
        <ByActivity
          items={items}
          render={(o) => (
            <article
              key={o.key}
              className={CARD}
              {...opens(() => onOpen(o), `Open obligation to ${o.payee || 'no supplier yet'}`)}
            >
              <CardHeading
                kicker={
                  <>
                    Obligation
                    <span className="text-muted-foreground font-mono font-normal normal-case">
                      · {o.po ? `PO ${o.po}` : 'no PO yet'}
                    </span>
                  </>
                }
                title={o.payee || 'No supplier yet'}
                subtitle={o.object}
                aside={<CardAmount label="Amount" value={formatPeso(o.amount)} />}
              />
              {o.particulars && <p className="text-sm">{o.particulars}</p>}
              <RemarkLine text={o.remarks} />
              {o.fromSavings && (
                <div className="mt-auto">
                  <SavingsBadge />
                </div>
              )}
            </article>
          )}
        />
      )}
    </div>
  )
}

function DvCards({
  items,
  onOpen,
}: {
  items: Disbursement[]
  onOpen: (item: Disbursement) => void
}) {
  const total = items.reduce((s, d) => s + d.amount, 0)
  const paid = items.filter((d) => d.paid).reduce((s, d) => s + d.amount, 0)
  return (
    <div className="space-y-3">
      <Tiles
        items={[
          { label: 'For disbursement', value: formatPeso(total) },
          { label: 'Paid', value: formatPeso(paid), hint: `${pct(paid, total).toFixed(0)}%` },
          { label: 'Still to pay', value: formatPeso(total - paid) },
          { label: 'Vouchers', value: String(items.length) },
        ]}
      />
      {items.length === 0 ? (
        <Empty>No amounts for disbursement in the WFP yet.</Empty>
      ) : (
        <ByActivity
          items={items}
          render={(d) => (
            <article
              key={d.key}
              className={CARD}
              {...opens(() => onOpen(d), `Open payment to ${d.payee || 'no payee yet'}`)}
            >
              <CardHeading
                kicker="Payment"
                title={d.payee || 'No payee yet'}
                subtitle={d.particulars}
                aside={<CardAmount label="Amount" value={formatPeso(d.amount)} />}
              />
              <RemarkLine text={d.remarks} />
              <div className="mt-auto flex flex-wrap items-center gap-2">
                <Badge
                  variant="outline"
                  className={cn(
                    d.paid ? 'border-success/50 text-success' : 'border-warning/50 text-warning',
                  )}
                >
                  {d.paid ? 'Paid' : 'Not yet paid'}
                </Badge>
                {d.fromSavings && <SavingsBadge />}
              </div>
            </article>
          )}
        />
      )}
    </div>
  )
}

/** A view-only tab: loads the program's sheets and shows one register built from them. */
export function ReportTab({
  kind,
  program,
  fiscalYear,
}: {
  kind: ReflectKind
  program: { id: string; code: string; name: string }
  fiscalYear: FiscalYearRow
}) {
  const { profile, programs } = useAuth()
  const sheets = useFinanceSheets([program.id], fiscalYear.id)
  const canEdit =
    canWriteProgram(
      profile,
      programs.map((p) => p.id),
      program.id,
    ) && fiscalYear.status !== 'locked'
  const all = useMemo(
    () =>
      new Map(
        (sheets.data ?? []).map((s) => [SHEET_NAME[s.meta.kind as SheetKind], s.data] as const),
      ),
    [sheets.data],
  )
  if (sheets.isError) return <ErrorState onRetry={() => void sheets.refetch()} />
  if (sheets.isPending) return <Skeleton className="h-[520px]" />
  const saved = (k: SheetKind) => sheets.data?.find((s) => s.meta.kind === k)?.data ?? null
  return (
    <ReportView
      kind={kind}
      wfp={saved('WFP')}
      savings={saved('savings')}
      others={all}
      program={program}
      fiscalYear={fiscalYear}
      canEdit={canEdit}
      sheetIds={{
        WFP: sheets.data?.find((s) => s.meta.kind === 'WFP')?.meta.id,
        savings: sheets.data?.find((s) => s.meta.kind === 'savings')?.meta.id,
      }}
    />
  )
}
