import { FileSpreadsheetIcon, Maximize2Icon, Minimize2Icon } from 'lucide-react'
import { useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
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
  const { full, enter, exit } = useFullScreen()
  // On a small screen the sheet is only usable at full size: it opens there first.
  const small = useSmallScreen()
  const locked = small && !full

  return (
    <div
      data-fit-root={full ? 'full' : undefined}
      className={cn(
        full && 'bg-background fixed inset-0 z-40 flex flex-col overflow-auto p-2 sm:p-4',
      )}
    >
      {full && (
        <div className="mb-2 flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate text-sm font-semibold">
            {program.code} · {fiscalYear.label} · {TAB_LABEL[active]}
          </p>
          <Button size="sm" variant="outline" onClick={exit}>
            <Minimize2Icon /> Exit full screen
          </Button>
        </div>
      )}
      <div className="relative">
        <div
          inert={locked}
          aria-hidden={locked || undefined}
          className={cn(locked && 'max-h-[60vh] overflow-hidden opacity-40 blur-[1px] select-none')}
        >
          <FinanceSheetView
            key={active}
            program={program}
            fiscalYear={fiscalYear}
            kind={active}
            workbook={workbook}
          />
        </div>
        {locked && (
          <div className="absolute inset-0 z-10 flex items-center justify-center p-4">
            <div className="bg-card max-w-sm rounded-xl border p-5 text-center shadow-lg">
              <Maximize2Icon className="text-primary mx-auto size-8" />
              <p className="mt-2 text-base font-semibold">
                Open the {TAB_LABEL[active]} in full screen
              </p>
              <p className="text-muted-foreground mt-1 text-sm">
                The sheet is too wide for this screen. Full screen gives it the whole screen for
                viewing and editing.
              </p>
              <Button size="lg" className="mt-4 w-full" onClick={enter}>
                <Maximize2Icon /> Open in full screen
              </Button>
            </div>
          </div>
        )}
      </div>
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
        <p className="text-muted-foreground ml-auto hidden self-center text-xs xl:block">
          Formulas can use the other tabs, e.g. <code>=SUM(Savings!D:D)</code>. One Save keeps every
          tab.
        </p>
        {!full && !small && (
          <Button
            size="sm"
            variant="outline"
            className="ml-auto self-center xl:ml-2"
            onClick={enter}
          >
            <Maximize2Icon /> Full screen
          </Button>
        )}
      </div>
    </div>
  )
}

const SMALL = '(max-width: 1023px)'
const subscribeSmall = (change: () => void) => {
  const mq = window.matchMedia(SMALL)
  mq.addEventListener('change', change)
  return () => mq.removeEventListener('change', change)
}
/** Screens narrower than a laptop (phones, tablets, small windows). */
function useSmallScreen() {
  return useSyncExternalStore(
    subscribeSmall,
    () => window.matchMedia(SMALL).matches,
    () => false,
  )
}

/**
 * Full screen: the workbook covers the page (above the sidebar and header, below
 * dialogs), and the browser goes full screen where it can. The whole page goes full
 * screen, not the workbook alone, so dialogs and dropdowns still show.
 */
function useFullScreen() {
  const [full, setFull] = useState(false)
  const enter = useCallback(() => {
    setFull(true)
    void document.documentElement.requestFullscreen?.().catch(() => {})
  }, [])
  const exit = useCallback(() => {
    setFull(false)
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  }, [])
  useEffect(() => {
    if (!full) return
    // Leaving the browser's full screen (Esc) leaves ours too.
    const onChange = () => {
      if (!document.fullscreenElement) setFull(false)
    }
    document.addEventListener('fullscreenchange', onChange)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // The grid sizes itself to its new room.
    const frame = requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      document.body.style.overflow = overflow
      cancelAnimationFrame(frame)
      requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
    }
  }, [full])
  return { full, enter, exit }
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
