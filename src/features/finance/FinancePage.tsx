import {
  BanknoteIcon,
  ClipboardListIcon,
  EyeIcon,
  FileSpreadsheetIcon,
  LandmarkIcon,
  ListChecksIcon,
  PencilIcon,
  PiggyBankIcon,
  ReceiptTextIcon,
  SettingsIcon,
  type LucideIcon,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { SelectNative } from '@/components/ui/select-native'
import { ReportTab } from '@/features/sheets/components/ReportView'
import { WorkbookProvider, WorkbookView } from '@/features/sheets/components/WorkbookView'
import type { ReflectKind } from '@/features/sheets/reflect'
import { useOpenWorkbook, WORKBOOK_KINDS, type WorkbookKind } from '@/features/sheets/workbook'
import { useWorkspace } from '@/features/workspace/workspace-context'
import { cn } from '@/lib/utils'
import { BudgetSettings } from './components/BudgetSettings'

// The working files (WFP, Savings, Allotments) are typed in; they are the tabs of one
// workbook. The others are built from the WFP and the Savings and only displayed.
const WORK_TABS: { kind: WorkbookKind; label: string; icon: LucideIcon; hint: string }[] = [
  {
    kind: 'WFP',
    label: 'WFP',
    icon: FileSpreadsheetIcon,
    hint: 'Work and Financial Plan: where everything is typed',
  },
  {
    kind: 'savings',
    label: 'Savings',
    icon: PiggyBankIcon,
    hint: 'Items paid from the balances of WFP activities',
  },
  {
    kind: 'allotments',
    label: 'Allotments',
    icon: LandmarkIcon,
    hint: 'SARO, sub-allotments and other releases',
  },
]
const VIEW_TABS: { tab: string; kind: ReflectKind; label: string; icon: LucideIcon }[] = [
  { tab: 'ppmp', kind: 'PPMP', label: 'PPMP', icon: ClipboardListIcon },
  { tab: 'app', kind: 'APP', label: 'APP', icon: ListChecksIcon },
  { tab: 'ors', kind: 'obligations', label: 'ORS register', icon: ReceiptTextIcon },
  { tab: 'dv', kind: 'disbursements', label: 'DV register', icon: BanknoteIcon },
]
const TABS = ['wfp', ...VIEW_TABS.map((t) => t.tab), 'budget']
const isWorkbookKind = (v: string | null): v is WorkbookKind =>
  (WORKBOOK_KINDS as readonly string[]).includes(v ?? '')

/** /finance: the program's finance sheets for the workspace fiscal year. */
export default function FinancePage() {
  const [params, setParams] = useSearchParams()
  const requested =
    params.get('tab') === 'plans' ? (params.get('plan') ?? 'wfp').toLowerCase() : params.get('tab')
  // ?tab=savings (older links) and ?sheet=savings both open the Savings tab.
  const sheetParam = isWorkbookKind(requested) ? requested : params.get('sheet')
  const sheet: WorkbookKind = isWorkbookKind(sheetParam) ? sheetParam : 'WFP'
  const tab = TABS.includes(requested ?? '') ? requested! : 'wfp'
  const showSheet = (kind: WorkbookKind) =>
    setParams(kind === 'WFP' ? {} : { sheet: kind }, { replace: true })
  const showTab = (t: string) => setParams({ tab: t }, { replace: true })

  const { fiscalYear, selectedProgramIds, programs } = useWorkspace()
  const scope = { programIds: selectedProgramIds, fiscalYearId: fiscalYear?.id ?? null }
  const scopePrograms = programs.filter((p) => selectedProgramIds.includes(p.id))
  const [picked, setPicked] = useState('')
  const program = scopePrograms.find((p) => p.id === picked) ?? scopePrograms[0]
  const pickFirst = (
    <p className="text-muted-foreground text-sm">Pick a fiscal year and program in the top bar.</p>
  )

  const body = (
    <>
      <SheetTabs tab={tab} sheet={sheet} onSheet={showSheet} onTab={showTab} />
      {/* Kept mounted, so unsaved changes survive a look at the other tabs. */}
      <div role="tabpanel" hidden={tab !== 'wfp'} className="mt-3">
        {program && fiscalYear ? (
          <WorkbookView
            key={`${program.id}-${fiscalYear.id}`}
            program={program}
            fiscalYear={fiscalYear}
            active={sheet}
            onActive={showSheet}
          />
        ) : (
          pickFirst
        )}
      </div>
      {VIEW_TABS.filter((t) => t.tab === tab).map((t) => (
        <div key={t.tab} role="tabpanel" className="mt-3">
          {program && fiscalYear ? (
            <ReportTab
              key={`${program.id}-${fiscalYear.id}-${t.kind}`}
              program={program}
              fiscalYear={fiscalYear}
              kind={t.kind}
            />
          ) : (
            pickFirst
          )}
        </div>
      ))}
      {tab === 'budget' && (
        <div role="tabpanel" className="mt-3">
          <BudgetSettings scope={scope} />
        </div>
      )}
    </>
  )

  return (
    <div className="space-y-4">
      <PageHeader
        title="Finance"
        description={`${fiscalYear?.label ?? 'No fiscal year'} · ${
          program ? `${program.code} — ${program.name}` : 'No program'
        }. Work in the WFP like in Excel; the PPMP, APP, ORS and DV follow it by themselves.`}
        actions={
          scopePrograms.length > 1 && (
            <SelectNative
              aria-label="Program"
              className="w-56"
              value={program?.id ?? ''}
              onChange={(e) => setPicked(e.target.value)}
            >
              {scopePrograms.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </SelectNative>
          )
        }
      />
      {program && fiscalYear ? (
        <WorkbookProvider
          key={`${program.id}-${fiscalYear.id}`}
          program={program}
          fiscalYear={fiscalYear}
        >
          {body}
        </WorkbookProvider>
      ) : (
        body
      )}
    </div>
  )
}

/** The sheet tabs, in labelled groups: the files you type in, and the ones built from them. */
function SheetTabs({
  tab,
  sheet,
  onSheet,
  onTab,
}: {
  tab: string
  sheet: WorkbookKind
  onSheet: (kind: WorkbookKind) => void
  onTab: (tab: string) => void
}) {
  const workbook = useOpenWorkbook()
  return (
    <nav aria-label="Finance sheets" className="flex flex-wrap items-end gap-x-4 gap-y-3">
      <TabGroup icon={PencilIcon} label="Working files · type here" tone="primary">
        {WORK_TABS.map((t) => (
          <TabButton
            key={t.kind}
            icon={t.icon}
            selected={tab === 'wfp' && sheet === t.kind}
            tone="primary"
            title={t.hint}
            onClick={() => onSheet(t.kind)}
          >
            {t.label}
            {workbook?.working[t.kind] && (
              <span
                className="bg-warning size-2 rounded-full"
                title="Unsaved changes"
                aria-label="Unsaved changes"
              />
            )}
          </TabButton>
        ))}
      </TabGroup>
      <TabGroup icon={EyeIcon} label="Built from the WFP · view only">
        {VIEW_TABS.map((t) => (
          <TabButton
            key={t.tab}
            icon={t.icon}
            selected={tab === t.tab}
            title="Built from the WFP and the Savings. Edit those to change it."
            onClick={() => onTab(t.tab)}
          >
            {t.label}
          </TabButton>
        ))}
      </TabGroup>
      <TabGroup icon={SettingsIcon} label="Setup">
        <TabButton
          icon={SettingsIcon}
          selected={tab === 'budget'}
          title="Year budgets per program"
          onClick={() => onTab('budget')}
        >
          Budget settings
        </TabButton>
      </TabGroup>
    </nav>
  )
}

function TabGroup({
  icon: Icon,
  label,
  tone,
  children,
}: {
  icon: LucideIcon
  label: string
  tone?: 'primary'
  children: ReactNode
}) {
  return (
    <div className="min-w-0">
      <p
        className={cn(
          'mb-1 flex items-center gap-1 px-1 text-[11px] font-semibold tracking-wide uppercase',
          tone === 'primary' ? 'text-primary' : 'text-muted-foreground',
        )}
      >
        <Icon className="size-3" /> {label}
      </p>
      <div
        role="tablist"
        aria-label={label}
        className={cn(
          'flex flex-wrap gap-1 rounded-lg border p-1',
          tone === 'primary' ? 'border-primary/30 bg-primary/5' : 'bg-muted/60',
        )}
      >
        {children}
      </div>
    </div>
  )
}

function TabButton({
  icon: Icon,
  selected,
  tone,
  title,
  onClick,
  children,
}: {
  icon: LucideIcon
  selected: boolean
  tone?: 'primary'
  title: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      title={title}
      onClick={onClick}
      className={cn(
        'focus-visible:ring-ring inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2',
        selected
          ? tone === 'primary'
            ? 'bg-primary text-primary-foreground shadow-sm'
            : 'bg-card text-foreground ring-border shadow-sm ring-1'
          : 'text-muted-foreground hover:bg-card hover:text-foreground',
      )}
    >
      <Icon className="size-4" />
      {children}
    </button>
  )
}
