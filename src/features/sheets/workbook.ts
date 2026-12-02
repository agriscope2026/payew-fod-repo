// The working files as one workbook, like an Excel file with tabs: the WFP, the
// Savings and the Allotments. Unsaved changes of every tab are kept together, so
// formulas between tabs recalculate at once and one Save stores them all.
import { createContext, useCallback, useContext, useState } from 'react'
import { followChanges, SHEET_NAME, structuralChanges, type Sheet, type SheetKind } from './model'

export const WORKBOOK_KINDS = [
  'WFP',
  'savings',
  'allotments',
] as const satisfies readonly SheetKind[]
export type WorkbookKind = (typeof WORKBOOK_KINDS)[number]

export interface WorkbookState {
  /** Unsaved version of each changed tab. */
  working: Partial<Record<SheetKind, Sheet>>
  /**
   * The saved version each changed tab started from, so a save that finds a newer
   * version (someone else saved) can merge the two instead of failing.
   */
  bases: Partial<Record<SheetKind, Sheet>>
  setWorking: (kind: SheetKind, sheet: Sheet | null) => void
  /** Forgets the unsaved changes of these tabs (after saving them). */
  clear: (kinds: SheetKind[]) => void
  discardAll: () => void
}

type Changes = Partial<Record<SheetKind, Sheet>>

/**
 * @param stored the saved (or uploaded draft) version of a tab, for tabs without
 *   unsaved changes.
 */
export function useWorkbook(stored: (kind: SheetKind) => Sheet | null): WorkbookState {
  const [state, setState] = useState<{ working: Changes; bases: Changes }>({
    working: {},
    bases: {},
  })

  const setWorking = useCallback(
    (kind: SheetKind, sheet: Sheet | null) =>
      setState((old) => {
        const working = { ...old.working }
        const bases = { ...old.bases }
        const keepBase = (k: SheetKind) => {
          if (!bases[k]) {
            const from = stored(k)
            if (from) bases[k] = from
          }
        }
        if (sheet === null) {
          delete working[kind]
          delete bases[kind]
          return { working, bases }
        }
        // Rows or columns inserted or deleted here move the other tabs' references.
        const before = old.working[kind] ?? stored(kind)
        const changes = before ? structuralChanges(before, sheet) : []
        keepBase(kind)
        working[kind] = sheet
        if (changes.length) {
          for (const other of WORKBOOK_KINDS) {
            if (other === kind) continue
            const current = working[other] ?? stored(other)
            if (!current) continue
            const moved = followChanges(current, SHEET_NAME[kind], changes)
            if (moved !== current) {
              keepBase(other)
              working[other] = moved
            }
          }
        }
        return { working, bases }
      }),
    [stored],
  )
  const clear = useCallback(
    (kinds: SheetKind[]) =>
      setState((old) => {
        const working = { ...old.working }
        const bases = { ...old.bases }
        for (const k of kinds) {
          delete working[k]
          delete bases[k]
        }
        return { working, bases }
      }),
    [],
  )
  const discardAll = useCallback(() => setState({ working: {}, bases: {} }), [])
  return { working: state.working, bases: state.bases, setWorking, clear, discardAll }
}

export const WorkbookContext = createContext<WorkbookState | null>(null)

/** The open workbook's unsaved changes, for pages that show sheets built from it. */
export const useOpenWorkbook = () => useContext(WorkbookContext)
