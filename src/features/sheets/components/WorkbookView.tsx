import { FileSpreadsheetIcon } from 'lucide-react'
import { useCallback, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { FiscalYearRow } from '@/types/database'
import { useFinanceSheets } from '../api'
import type { SheetKind } from '../model'
import {
  useOpenWorkbook,
  useWorkbook,
  WORKBOOK_KINDS,
  WorkbookContext,
  type WorkbookKind,
  type WorkbookState,
} from '../workbook'
import { FinanceSheetView } from './FinanceSheetView'

const TAB_LABEL: Record<WorkbookKind, string> = {
  WFP: 'WFP',
  savings: 'Savings',
  allotments: 'Allotments',
}

/**
 * Keeps the workbook's unsaved changes for a program and year, so they survive moving
 * between Finance tabs and the view-only sheets can add to them.
 */
export function WorkbookProvider({
  program,
  fiscalYear,
  children,
}: {
  program: { id: string }
  fiscalYear: FiscalYearRow
  children: ReactNode
}) {
  const sheets = useFinanceSheets([program.id], fiscalYear.id)
  const stored = useCallback(
    (kind: SheetKind) => {
      const found = sheets.data?.find((s) => s.meta.kind === kind)
      return found ? (found.draft ?? found.data) : null
    },
    [sheets.data],
  )
  const workbook = useWorkbook(stored)
  return <WorkbookContext.Provider value={workbook}>{children}</WorkbookContext.Provider>
}

/**
 * The working files as one workbook: sheet tabs at the bottom, as in Excel. Formulas
 * can refer to the other tabs (e.g. =SUMIF(Savings!B:B, B15, Savings!D:D)), unsaved
 * changes of every tab recalculate together, and one Save stores them all.
 */
export function WorkbookView({
  program,
  fiscalYear,
  active,
  onActive,
}: {
  program: { id: string; code: string; name: string }
  fiscalYear: FiscalYearRow
  active: WorkbookKind
  onActive: (kind: WorkbookKind) => void
}) {
  const shared = useOpenWorkbook()
  const own = useWorkbookFallback(program, fiscalYear, !shared)
  const workbook = shared ?? own

  return (
    <div>
      <FinanceSheetView
        key={active}
        program={program}
        fiscalYear={fiscalYear}
        kind={active}
        workbook={workbook}
      />
      <div
        role="tablist"
        aria-label="Sheets in this workbook"
        className="mt-2 flex flex-wrap items-start gap-1 border-t-2 px-1 print:hidden"
      >
        {WORKBOOK_KINDS.map((kind) => {
          const selected = kind === active
          const unsaved = !!workbook.working[kind]
          return (
            <button
              key={kind}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onActive(kind)}
              className={cn(
                '-mt-0.5 inline-flex items-center gap-1.5 rounded-b-md border border-t-0 px-4 py-1.5 text-sm',
                selected
                  ? 'bg-card text-primary border-x-border border-b-primary border-b-2 font-semibold'
                  : 'bg-muted/60 text-muted-foreground hover:bg-accent hover:text-foreground border-transparent',
              )}
            >
              <FileSpreadsheetIcon className="size-3.5" />
              {TAB_LABEL[kind]}
              {unsaved && (
                <span
                  className="bg-warning size-2 rounded-full"
                  title="Unsaved changes"
                  aria-label="Unsaved changes"
                />
              )}
            </button>
          )
        })}
        <p className="text-muted-foreground ml-auto self-center text-xs">
          Formulas can use the other tabs, e.g. <code>=SUM(Savings!D:D)</code>. One Save keeps every
          tab.
        </p>
      </div>
    </div>
  )
}

/** A workbook of its own, when no WorkbookProvider is around. */
function useWorkbookFallback(
  program: { id: string },
  fiscalYear: FiscalYearRow,
  needed: boolean,
): WorkbookState {
  const sheets = useFinanceSheets(needed ? [program.id] : [], fiscalYear.id)
  const stored = useCallback(
    (kind: SheetKind) => {
      const found = sheets.data?.find((s) => s.meta.kind === kind)
      return found ? (found.draft ?? found.data) : null
    },
    [sheets.data],
  )
  return useWorkbook(stored)
}
