import {
  DownloadIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  HistoryIcon,
  LayoutDashboardIcon,
  LayoutGridIcon,
  ListOrderedIcon,
  Loader2Icon,
  SaveIcon,
  Table2Icon,
  UploadIcon,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useBlocker } from 'react-router-dom'
import { toast } from 'sonner'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/auth-context'
import { canWriteProgram } from '@/features/auth/permissions'
import { formatDate, formatDateTime } from '@/lib/format'
import { errorMessage } from '@/lib/supabase'
import type { FiscalYearRow } from '@/types/database'
import { useActivities } from '@/features/activities/api'
import { ActivityDialog } from '@/features/activities/components/ActivityDialog'
import { useActivityPhysical } from '@/features/activities/physical'
import { useActivityLookups } from '@/features/activities/use-activity-lookups'
import { formatPeso } from '@/lib/format'
import type { ActivityView } from '@/types/database'
import {
  loadSheet,
  loadVersion,
  useFinanceSheets,
  useSheetMutations,
  useSheetVersions,
  useSyncWfpActivities,
} from '../api'
import { useMasterList } from '@/features/settings/master-lists/api'
import { objectKey, type UacsCode } from '../derive'
import {
  createEvaluator,
  getCell,
  isWorkingKind,
  mergeSheets,
  setList,
  SHEET_NAME,
  SHEET_TITLE,
  type Evaluator,
  type Range,
  type Sheet,
  type SheetKind,
} from '../model'
import { matchesTemplate, sheetFromTemplate, templateFor } from '../templates'
import { renumberWfp } from '../numbering'
import {
  REFLECT_KINDS,
  reflectInto,
  reflectItems,
  savingsLines,
  wfpLines,
  type ReflectKind,
} from '../reflect'
import { headerRowCount, wfpActivities, wfpOutline } from '../wfp'
import { downloadXlsx } from '../xlsx-io'
import { AddCardDialog } from './AddCardDialog'
import { CardView } from './CardView'
import { DocumentView } from './DocumentView'
import { ReportView } from './ReportView'
import { WORKBOOK_KINDS, type WorkbookState } from '../workbook'
import { SavingsSummary } from './SavingsSummary'
import { SheetEditor } from './SheetEditor'
import { UploadDialog } from './UploadDialog'
import { WfpLink } from './WfpLink'

const outlineOfWfp = (sheet: Sheet, evaluator: Evaluator) => wfpOutline(sheet, 'WFP', evaluator)
const TOTAL_LABEL = /^\s*(grand\s+|sub-?\s*)?total\b/i
const SOURCE_HEADER = 'Source of Savings (WFP item)'
const OBJECT_HEADER = 'Object of Expenditure'

/** Same values, cell by cell: whether a display sheet needs saving again. */
function valuesOf(sheet: Sheet, name: string) {
  const ev = createEvaluator({ sheets: new Map([[name, sheet]]) })
  const rows: string[] = []
  sheet.rows.forEach((_, r) => {
    const row = sheet.cols.map((__, c) => ev.value(name, r, c))
    if (row.some((v) => v !== null && v !== '' && v !== false)) rows.push(JSON.stringify(row))
  })
  return rows.join('\n')
}

/**
 * Dropdown choices of the Savings sheet: the WFP's activities for Source of Savings, and
 * for Object of Expenditure the objects used in the WFP, the UACS account titles and
 * whatever is already in the column.
 */
function withSavingsChoices(sheet: Sheet | null, wfp: Sheet | null, codes: UacsCode[]) {
  if (!sheet) return sheet
  const colOf = (header: string) =>
    sheet.cols.findIndex((_, i) => String(getCell(sheet, 0, i)?.v ?? '').trim() === header)
  const ev = wfp ? createEvaluator({ sheets: new Map([['WFP', wfp]]) }) : null
  const titles = wfp && ev ? wfpActivities(wfp, 'WFP', ev).map((a) => a.title) : []
  const objectCol = colOf(OBJECT_HEADER)
  const typed =
    objectCol < 0
      ? []
      : sheet.rows.slice(1).map((_, i) => String(getCell(sheet, i + 1, objectCol)?.v ?? '').trim())
  const byKey = new Map<string, string>()
  for (const name of [
    ...(wfp && ev ? wfpLines(wfp, 'WFP', ev).map((l) => l.object) : []),
    ...codes.map((c) => c.name),
    ...typed,
    // Choices added with the toolbar's Dropdown button stay.
    ...(objectCol < 0 ? [] : (sheet.lists?.[sheet.cols[objectCol].id] ?? [])),
  ]) {
    const key = objectKey(name)
    if (key && !byKey.has(key)) byKey.set(key, name)
  }
  const objects = [...byKey.values()].sort((x, y) => x.localeCompare(y))

  let next = sheet
  const put = (c: number, choices: string[]) => {
    if (c < 0 || !choices.length) return
    const current = next.lists?.[next.cols[c].id]
    if (current && current.length === choices.length && current.every((t, i) => t === choices[i]))
      return
    next = setList(next, [c], choices)
  }
  put(colOf(SOURCE_HEADER), titles)
  put(objectCol, objects)
  return next
}

/** One finance sheet of a program and year: edit, upload, finalize, export. */
export function FinanceSheetView({
  program,
  fiscalYear,
  kind,
  workbook,
}: {
  program: { id: string; code: string; name: string }
  fiscalYear: FiscalYearRow
  kind: SheetKind
  /** The WFP, Savings and Allotments share unsaved changes and one Save. */
  workbook?: WorkbookState
}) {
  const { profile, programs } = useAuth()
  const sheets = useFinanceSheets([program.id], fiscalYear.id)
  const mutations = useSheetMutations()
  const [ownWorking, setOwnWorking] = useState<Sheet | null>(null)
  const working = workbook ? (workbook.working[kind] ?? null) : ownWorking
  const setWorking = (next: Sheet | null) =>
    workbook ? workbook.setWorking(kind, next) : setOwnWorking(next)
  // Tabs of the workbook with unsaved changes (just this sheet outside a workbook).
  const pending: SheetKind[] = workbook
    ? (Object.keys(workbook.working) as SheetKind[])
    : ownWorking
      ? [kind]
      : []
  const anyDirty = pending.length > 0
  const [uploadOpen, setUploadOpen] = useState(false)
  const [card, setCard] = useState<{ range: Range; evaluator: Evaluator } | null>(null)
  const [editorKey, setEditorKey] = useState(0)
  const [view, setView] = useState<'sheet' | 'cards' | 'document'>('sheet')
  const [openActivity, setOpenActivity] = useState<ActivityView | null>(null)
  const sync = useSyncWfpActivities()
  // The Activities side of WFP rows: only loaded on the WFP tab.
  const wfpScope = kind === 'WFP' ? [program.id] : []
  const { data: activities = [] } = useActivities({
    programIds: wfpScope,
    fiscalYearId: fiscalYear.id,
  })
  const { data: physical } = useActivityPhysical(wfpScope, fiscalYear.id)
  const lookups = useActivityLookups()

  const loaded = sheets.data?.find((s) => s.meta.kind === kind)
  const isDraft = !!loaded?.draft
  const base = loaded ? (loaded.draft ?? loaded.data) : null
  const sheet = working ?? base
  const name = SHEET_NAME[kind]
  const canWrite =
    canWriteProgram(
      profile,
      programs.map((p) => p.id),
      program.id,
    ) && fiscalYear.status !== 'locked'

  // Other sheets for formulas, with the workbook's unsaved changes, so they recalculate live.
  const unsaved = workbook?.working
  const others = useMemo(
    () =>
      new Map(
        (sheets.data ?? [])
          .filter((s) => s.meta.kind !== kind)
          .map((s) => {
            const k = s.meta.kind as SheetKind
            return [SHEET_NAME[k], unsaved?.[k] ?? s.data] as const
          }),
      ),
    [sheets.data, kind, unsaved],
  )
  const allSheets = useMemo(
    () =>
      new Map(
        (sheets.data ?? []).map((s) => [SHEET_NAME[s.meta.kind as SheetKind], s.data] as const),
      ),
    [sheets.data],
  )
  const savedOf = (k: SheetKind) => sheets.data?.find((s) => s.meta.kind === k)?.data ?? null
  const { data: uacs = [] } = useMasterList('uacs_codes')
  const codes = useMemo<UacsCode[]>(
    () =>
      (uacs as unknown as { code: string; name: string }[]).map((u) => ({
        code: u.code,
        name: u.name,
      })),
    [uacs],
  )
  // The Savings sheet picks its source from the WFP's activities.
  const savedWfp = kind === 'savings' ? savedOf('WFP') : null
  const editorSheet = kind === 'savings' ? withSavingsChoices(sheet, savedWfp, codes) : sheet

  useEffect(() => {
    if (!anyDirty) return
    const h = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [anyDirty])
  const blocker = useBlocker(anyDirty)
  useEffect(() => {
    if (blocker.state === 'blocked') {
      if (window.confirm(`Leave without saving your changes to the ${name}?`)) blocker.proceed()
      else blocker.reset()
    }
  }, [blocker, name])

  if (sheets.isError) return <ErrorState onRetry={() => void sheets.refetch()} />
  if (sheets.isPending) return <Skeleton className="h-[520px]" />
  if (!isWorkingKind(kind)) {
    return (
      <ReportView
        kind={kind as ReflectKind}
        wfp={savedOf('WFP')}
        savings={savedOf('savings')}
        others={allSheets}
        program={program}
        fiscalYear={fiscalYear}
      />
    )
  }

  const start = async (from: Sheet, templateKey: string | null) => {
    const id = await mutations.create.mutateAsync({
      programId: program.id,
      fiscalYearId: fiscalYear.id,
      kind,
      sheet: from,
      templateKey,
    })
    return id
  }

  /** The empty template as a file to fill in and upload back. */
  const downloadTemplate = () => {
    const template = sheetFromTemplate(kind)
    void downloadXlsx({
      sheet: template,
      sheetName: name,
      evaluator: createEvaluator({ sheets: new Map([[name, template]]) }),
      title: `${fiscalYear.label} ${SHEET_TITLE[kind]}`,
      subtitle: `${program.code} — ${program.name} · template`,
      fileName: `PAYEW-${name}-template.xlsx`,
    }).catch((e) => toast.error(errorMessage(e, 'The file could not be created.')))
  }

  const upload = async (uploaded: Sheet, source: string) => {
    const id = loaded?.meta.id ?? (await start(sheetFromTemplate(kind), templateFor(kind).key))
    await mutations.saveDraft.mutateAsync({ id, draft: uploaded, source })
    setWorking(null)
    setEditorKey((k) => k + 1)
    toast.success('Draft opened. Clean up the table, then choose Finalize.')
  }

  if (!loaded || !sheet) {
    return (
      <>
        <EmptyState
          icon={FileSpreadsheetIcon}
          title={`No ${name} yet`}
          description={
            canWrite
              ? `Start from the ${templateFor(kind).name} template, or upload your own file.`
              : 'Someone who can edit this program’s records needs to start it.'
          }
          action={
            canWrite && (
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  disabled={mutations.create.isPending}
                  onClick={() =>
                    void start(sheetFromTemplate(kind), templateFor(kind).key).catch((e) =>
                      toast.error(errorMessage(e)),
                    )
                  }
                >
                  {mutations.create.isPending && <Loader2Icon className="animate-spin" />} Start
                  from template
                </Button>
                <Button variant="outline" onClick={() => setUploadOpen(true)}>
                  <UploadIcon /> Upload a file
                </Button>
              </div>
            )
          }
        />
        <UploadDialog
          open={uploadOpen}
          onOpenChange={setUploadOpen}
          kind={kind}
          sheetLabel={name}
          onUpload={upload}
          onDownloadTemplate={downloadTemplate}
        />
      </>
    )
  }

  const meta = loaded.meta
  const evaluatorFor = (s: Sheet) => createEvaluator({ sheets: new Map([...others, [name, s]]) })

  /** Saved sheets by name, with some replaced by newer versions. */
  const bookWith = (changed: Partial<Record<SheetKind, Sheet>>) => {
    const book = new Map(allSheets)
    for (const [k, v] of Object.entries(changed)) book.set(SHEET_NAME[k as SheetKind], v!)
    return book
  }

  /**
   * After a save: the program's activities from the WFP, then the PPMP, APP, ORS and DV
   * rebuilt from the WFP and the Savings.
   */
  const afterSave = async (saved: Partial<Record<SheetKind, Sheet>>, quiet = true) => {
    const ev = createEvaluator({ sheets: bookWith(saved) })
    const wfpMeta = sheets.data?.find((s) => s.meta.kind === 'WFP')?.meta
    if (saved.WFP && wfpMeta) {
      try {
        const items = wfpActivities(saved.WFP, SHEET_NAME.WFP, ev)
        const r = await sync.mutateAsync({ sheetId: wfpMeta.id, items })
        if (!quiet || r.created || r.removed)
          toast.success(
            `Activities updated: ${r.created} added, ${r.updated} changed${r.removed ? `, ${r.removed} no longer in the WFP` : ''}`,
          )
      } catch (e) {
        toast.error(`The WFP was saved, but the activities were not updated: ${errorMessage(e)}`)
      }
    }
    if (saved.WFP || saved.savings)
      await reflectOthers(saved.WFP ?? savedOf('WFP'), saved.savings ?? savedOf('savings'), ev)
  }

  /**
   * Rebuilds the PPMP, APP, ORS and DV registers from the WFP and the Savings. They are
   * only displayed, so each is replaced whole, and saved only when something changed.
   */
  const reflectOthers = async (wfp: Sheet | null, savings: Sheet | null, ev: Evaluator) => {
    if (!wfp) return
    const lines = [
      ...wfpLines(wfp, SHEET_NAME.WFP, ev),
      ...(savings ? savingsLines(savings, SHEET_NAME.savings, ev) : []),
    ]
    const done: string[] = []
    for (const target of REFLECT_KINDS) {
      const existing = sheets.data?.find((s) => s.meta.kind === target)
      const items = reflectItems(target, lines, codes)
      if (!existing && !items.length) continue
      const built = reflectInto(target, sheetFromTemplate(target, items.length), items)?.sheet
      if (!built) continue
      const targetName = SHEET_NAME[target]
      if (existing && valuesOf(existing.data, targetName) === valuesOf(built, targetName)) continue
      try {
        if (existing) {
          await mutations.save.mutateAsync({
            id: existing.meta.id,
            version: existing.meta.version,
            sheet: built,
            isCustom: false,
            templateKey: templateFor(target).key,
          })
        } else {
          await mutations.create.mutateAsync({
            programId: program.id,
            fiscalYearId: fiscalYear.id,
            kind: target,
            sheet: built,
            templateKey: templateFor(target).key,
          })
        }
        done.push(targetName)
      } catch (e) {
        toast.error(`${targetName} was not updated: ${errorMessage(e)}`)
      }
    }
    if (done.length) toast.success(`Updated from the WFP: ${done.join(', ')}`)
  }
  const custom = isDraft || !matchesTemplate(kind, sheet)

  /** WFP numbering (phases, 1.1., a.) is put in order whenever the sheet is saved. */
  const numbered = (s: Sheet, book = bookWith({})) =>
    kind === 'WFP'
      ? renumberWfp(s, SHEET_NAME.WFP, createEvaluator({ sheets: new Map([...book, ['WFP', s]]) }))
      : s

  /** Saves every tab with unsaved changes; uploaded drafts stay drafts. */
  const save = async () => {
    const changes: Partial<Record<SheetKind, Sheet>> = workbook
      ? { ...workbook.working }
      : ownWorking
        ? { [kind]: ownWorking }
        : {}
    const kinds = Object.keys(changes) as SheetKind[]
    if (!kinds.length) return
    const book = bookWith(changes)
    const saved: Partial<Record<SheetKind, Sheet>> = {}
    const done: SheetKind[] = []
    try {
      for (const k of kinds) {
        const target = sheets.data?.find((x) => x.meta.kind === k)
        if (!target) continue
        let next = changes[k]!
        if (k === 'WFP')
          next = renumberWfp(
            next,
            'WFP',
            createEvaluator({ sheets: new Map([...book, ['WFP', next]]) }),
          )
        if (target.draft) {
          await mutations.saveDraft.mutateAsync({ id: target.meta.id, draft: next })
        } else {
          const store = (version: number, sheet: Sheet) => {
            // Custom means the layout differs from the template, whatever it was before.
            const keepsTemplate = matchesTemplate(k, sheet)
            return mutations.save.mutateAsync({
              id: target.meta.id,
              version,
              sheet,
              isCustom: !keepsTemplate,
              templateKey: keepsTemplate ? templateFor(k).key : null,
            })
          }
          try {
            await store(target.meta.version, next)
          } catch (e) {
            // Someone saved this sheet (or a remark or status was written) since it was
            // opened: keep both sets of changes when they touch different cells.
            const base = workbook?.bases[k]
            if ((e as { code?: string }).code !== '40001' || !base) throw e
            const latest = await loadSheet(target.meta.id)
            const merged = mergeSheets(base, next, latest.sheet)
            if (!merged)
              throw new Error(
                `The ${SHEET_NAME[k]} was changed elsewhere while you were editing, with rows or columns added or removed on both sides. Copy your changes, reload the page and apply them again.`,
                { cause: e },
              )
            if (merged.conflicts.length)
              throw new Error(
                `The ${SHEET_NAME[k]} was changed elsewhere in the same cells you edited (${merged.conflicts.slice(0, 6).join(', ')}${merged.conflicts.length > 6 ? '…' : ''}). Reload the page to see the other version.`,
                { cause: e },
              )
            next =
              k === 'WFP'
                ? renumberWfp(
                    merged.sheet,
                    'WFP',
                    createEvaluator({ sheets: new Map([...book, ['WFP', merged.sheet]]) }),
                  )
                : merged.sheet
            await store(latest.meta.version, next)
            toast.info(
              `The ${SHEET_NAME[k]} had also been changed elsewhere. Both sets of changes were kept.`,
            )
          }
          saved[k] = next
        }
        done.push(k)
      }
      toast.success(`Saved: ${done.map((k) => SHEET_NAME[k]).join(', ')}`)
      void afterSave(saved)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      if (workbook) workbook.clear(done)
      else if (done.length) setOwnWorking(null)
    }
  }

  const discardAll = () => {
    if (
      pending.length > 1 &&
      !window.confirm(
        `Discard the unsaved changes in ${pending.map((k) => SHEET_NAME[k]).join(' and ')}?`,
      )
    )
      return
    if (workbook) workbook.discardAll()
    else setOwnWorking(null)
  }

  const finalize = async () => {
    if (!window.confirm(`Make this table the ${name}? The current one stays in Version history.`))
      return
    try {
      const final = numbered(working ?? loaded.draft!)
      await mutations.finalize.mutateAsync({
        id: meta.id,
        version: meta.version,
        sheet: final,
      })
      void afterSave({ [kind]: final }, false)
      setWorking(null)
      setEditorKey((k) => k + 1)
      toast.success(`${name} finalized`)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  const discardDraft = async () => {
    if (!window.confirm('Discard the uploaded draft? The current sheet is not changed.')) return
    try {
      await mutations.saveDraft.mutateAsync({ id: meta.id, draft: null })
      setWorking(null)
      setEditorKey((k) => k + 1)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  const exportFile = () => {
    const subtitle = `${program.code} — ${program.name} · exported ${formatDate(new Date().toISOString())}`
    const savings = kind === 'WFP' ? savedOf('savings') : null
    const ev = evaluatorFor(sheet)
    return downloadXlsx({
      sheet,
      sheetName: name,
      evaluator: ev,
      title: `${fiscalYear.label} ${SHEET_TITLE[kind]}`,
      subtitle,
      fileName: `PAYEW-${program.code}-${name}-${fiscalYear.label}.xlsx`.replace(/\s+/g, '-'),
      outline: kind === 'WFP' ? wfpOutline(sheet, name, ev) : undefined,
      more: savings
        ? [
            {
              sheet: savings,
              sheetName: SHEET_NAME.savings,
              evaluator: ev,
              title: `${fiscalYear.label} ${SHEET_TITLE.savings}`,
              subtitle,
            },
          ]
        : undefined,
    }).catch((e) => toast.error(errorMessage(e, 'The file could not be created.')))
  }

  const saving =
    mutations.save.isPending || mutations.saveDraft.isPending || mutations.finalize.isPending

  const rowExtras =
    kind === 'WFP' && !isDraft
      ? (row: number, ev: Evaluator) => {
          const block = wfpActivities(sheet, name, ev).find((a) => row >= a.row && row <= a.lastRow)
          if (!block) return null
          const linkedId = [...(physical?.values() ?? [])].find(
            (p) => p.wfp_row_id === block.rowId,
          )?.activity_id
          const view = activities.find((a) => a.id === linkedId)
          return (
            <>
              <p className="font-medium">{block.title}</p>
              <p className="text-muted-foreground text-xs">
                Target {block.target ?? '—'} {block.unit ?? ''} · budget {formatPeso(block.budget)}{' '}
                · obligated {formatPeso(block.obligated)} · disbursed {formatPeso(block.disbursed)}
              </p>
              {view ? (
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  onClick={() => setOpenActivity(view)}
                >
                  Open activity details
                </Button>
              ) : (
                <p className="text-muted-foreground mt-1 text-xs">
                  Save the WFP to add it to the Activities page.
                </p>
              )}
            </>
          )
        }
      : undefined

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium">{SHEET_TITLE[kind]}</span>
        <div
          className="bg-card inline-flex rounded-md border p-0.5 print:hidden"
          role="group"
          aria-label="View"
        >
          {(
            [
              ['sheet', 'Sheet', Table2Icon],
              ['cards', 'Cards', LayoutGridIcon],
              ['document', 'Document', FileTextIcon],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              aria-pressed={view === value}
              onClick={() => setView(value)}
              className={
                view === value
                  ? 'bg-primary text-primary-foreground inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs'
                  : 'hover:bg-accent inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs'
              }
            >
              <Icon className="size-3.5" /> {label}
            </button>
          ))}
        </div>
        {isDraft ? (
          <Badge variant="outline" className="border-warning/50 text-warning">
            Draft from upload
          </Badge>
        ) : custom ? (
          <Badge variant="outline">
            Custom{meta.source_name ? ` · from ${meta.source_name}` : ''}
          </Badge>
        ) : (
          <Badge variant="outline">Template · {templateFor(kind).name}</Badge>
        )}
        {anyDirty && (
          <Badge variant="secondary">
            Unsaved changes
            {pending.some((k) => k !== kind)
              ? ` · ${pending.map((k) => SHEET_NAME[k]).join(', ')}`
              : ''}
          </Badge>
        )}
        <span className="text-muted-foreground text-xs">
          Version {meta.version} · saved {formatDateTime(meta.updated_at)}
        </span>
      </div>

      {kind === 'savings' && !isDraft && (
        <SavingsSummary wfp={savedOf('WFP')} savings={sheet} evaluator={evaluatorFor(sheet)} />
      )}
      {isDraft && (
        <div className="border-warning/40 bg-warning/5 flex flex-wrap items-center gap-3 rounded-md border px-3 py-2 text-sm">
          <p className="flex-1">
            You are cleaning up <b>{loaded.draftSource ?? 'an uploaded table'}</b>. Remove what you
            don’t need, fix the columns and formats, then finalize it to replace the current {name}.
          </p>
          {canWrite && (
            <>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void discardDraft()}
                disabled={saving}
              >
                Discard draft
              </Button>
              <Button size="sm" onClick={() => void finalize()} disabled={saving}>
                Finalize
              </Button>
            </>
          )}
        </div>
      )}

      {view === 'document' ? (
        <DocumentView
          sheet={sheet}
          sheetName={name}
          kind={kind}
          evaluator={evaluatorFor(sheet)}
          heading={`${fiscalYear.label} ${SHEET_TITLE[kind]}`}
          subheading={`${program.code} — ${program.name} · as of ${formatDate(new Date().toISOString())}`}
        />
      ) : view === 'cards' ? (
        <CardView
          sheet={editorSheet ?? sheet}
          sheetName={name}
          kind={kind}
          evaluator={evaluatorFor(sheet)}
          readOnly={!canWrite}
          dirty={anyDirty}
          saving={saving}
          onChange={setWorking}
          onSave={() => void save()}
          rowExtras={rowExtras}
        />
      ) : (
        <SheetEditor
          key={`${meta.id}-${editorKey}-${isDraft}`}
          sheet={editorSheet ?? sheet}
          sheetName={name}
          otherSheets={others}
          pickSources={
            workbook
              ? WORKBOOK_KINDS.filter((k) => k !== kind).flatMap((k) => {
                  const other = others.get(SHEET_NAME[k])
                  return other ? [{ name: SHEET_NAME[k], sheet: other }] : []
                })
              : undefined
          }
          readOnly={!canWrite}
          onChange={setWorking}
          onSave={() => void save()}
          onAddCard={
            isDraft
              ? undefined
              : (range, evaluator) => {
                  if (anyDirty)
                    return toast.error('Save the sheet first, so the card points at saved cells.')
                  setCard({ range, evaluator })
                }
          }
          outlineOf={kind === 'WFP' ? outlineOfWfp : undefined}
          onTotalCard={
            isDraft
              ? undefined
              : (c, evaluator) => {
                  if (anyDirty)
                    return toast.error('Save the sheet first, so the card points at saved cells.')
                  // Use the sheet's own total cell when it has one; otherwise add up the column.
                  const header = headerRowCount(sheet)
                  const totalRow = sheet.rows.findIndex((_, r) => {
                    const label = sheet.cols
                      .map((__, k) => evaluator.value(name, r, k))
                      .find((v) => typeof v === 'string' && v.trim() !== '')
                    return (
                      typeof label === 'string' &&
                      TOTAL_LABEL.test(label) &&
                      typeof evaluator.value(name, r, c) === 'number'
                    )
                  })
                  setCard({
                    range:
                      totalRow >= 0
                        ? { r1: totalRow, c1: c, r2: totalRow, c2: c }
                        : { r1: header, c1: c, r2: sheet.rows.length - 1, c2: c },
                    evaluator,
                  })
                }
          }
          rowExtras={rowExtras}
          actions={
            <>
              {kind === 'WFP' && canWrite && (
                <Button
                  size="sm"
                  variant="outline"
                  title="Puts phases, activities, sub-activities and lettered items in order. Also done on every save."
                  onClick={() => {
                    const next = numbered(sheet)
                    if (next === sheet) return toast.info('The numbering is already in order.')
                    setWorking(next)
                    toast.success('Numbering fixed. Save to keep it.')
                  }}
                >
                  <ListOrderedIcon /> Fix numbering
                </Button>
              )}
              {kind === 'WFP' && !isDraft && (
                <WfpLink
                  sheet={sheet}
                  activityCount={wfpActivities(sheet, name, evaluatorFor(sheet)).length}
                  readOnly={!canWrite}
                  syncing={sync.isPending}
                  canSync={canWrite && !anyDirty}
                  onChange={setWorking}
                  onSync={() => void afterSave({ WFP: sheet }, false)}
                />
              )}
              {canWrite && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setUploadOpen(true)}
                  disabled={anyDirty}
                >
                  <UploadIcon /> Upload
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => void exportFile()}>
                <DownloadIcon /> Export
              </Button>
              {!isDraft && (
                <VersionHistory
                  sheetId={meta.id}
                  disabled={!canWrite}
                  onRestore={(restored, version) => {
                    setWorking(restored)
                    toast.success(`Version ${version} loaded. Save to keep it.`)
                  }}
                  onTemplate={() => {
                    if (
                      !window.confirm(
                        `Replace the ${name} with an empty ${templateFor(kind).name} template?`,
                      )
                    )
                      return
                    setWorking(sheetFromTemplate(kind))
                    toast.success('Template loaded. Save to keep it.')
                  }}
                />
              )}
              {!isDraft && (
                <Button
                  size="sm"
                  variant="outline"
                  title="Select cells, then show them on the dashboard"
                  onClick={() =>
                    toast.info('Select the cells, then right-click and choose “Show on dashboard”.')
                  }
                >
                  <LayoutDashboardIcon /> Dashboard card
                </Button>
              )}
              {canWrite && (
                <>
                  {anyDirty && (
                    <Button size="sm" variant="ghost" onClick={discardAll}>
                      Discard
                    </Button>
                  )}
                  <Button size="sm" disabled={!anyDirty || saving} onClick={() => void save()}>
                    {saving ? <Loader2Icon className="animate-spin" /> : <SaveIcon />} Save
                  </Button>
                </>
              )}
            </>
          }
        />
      )}

      <UploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        kind={kind}
        sheetLabel={name}
        onUpload={upload}
        onDownloadTemplate={downloadTemplate}
      />
      {openActivity && (
        <ActivityDialog
          activity={openActivity}
          physical={physical?.get(openActivity.id)}
          unitName={
            lookups.name.unit(openActivity.unit_id) ||
            physical?.get(openActivity.id)?.unit_label ||
            ''
          }
          canEdit={canWrite}
          onClose={() => setOpenActivity(null)}
        />
      )}
      {card && (
        <AddCardDialog
          open
          onOpenChange={(o) => !o && setCard(null)}
          sheet={sheet}
          sheetName={name}
          sheetId={meta.id}
          programId={program.id}
          fiscalYearId={fiscalYear.id}
          evaluator={card.evaluator}
          range={card.range}
        />
      )}
    </div>
  )
}

function VersionHistory({
  sheetId,
  disabled,
  onRestore,
  onTemplate,
}: {
  sheetId: string
  disabled: boolean
  onRestore: (sheet: Sheet, version: number) => void
  onTemplate: () => void
}) {
  const [open, setOpen] = useState(false)
  const { data: versions, isPending } = useSheetVersions(open ? sheetId : null)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button size="sm" variant="outline">
          <HistoryIcon /> History
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="max-h-80 w-72 overflow-y-auto p-2">
        <p className="text-muted-foreground px-1 pb-1 text-xs">Earlier saved versions (last 30)</p>
        {isPending ? (
          <Skeleton className="h-16" />
        ) : !versions?.length ? (
          <p className="px-1 py-2 text-sm">No earlier versions yet.</p>
        ) : (
          versions.map((v) => (
            <button
              key={v.id}
              type="button"
              disabled={disabled}
              className="hover:bg-accent flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-sm disabled:opacity-60"
              onClick={() =>
                void loadVersion(v.id)
                  .then((s) => {
                    onRestore(s, v.version)
                    setOpen(false)
                  })
                  .catch((e) => toast.error(errorMessage(e)))
              }
            >
              <span>Version {v.version}</span>
              <span className="text-muted-foreground text-xs">{formatDateTime(v.saved_at)}</span>
            </button>
          ))
        )}
        {!disabled && (
          <button
            type="button"
            className="hover:bg-accent mt-1 w-full rounded border-t px-2 py-2 text-left text-sm"
            onClick={() => {
              setOpen(false)
              onTemplate()
            }}
          >
            Start over from the template
            <span className="text-muted-foreground block text-xs">
              The current sheet stays in this history.
            </span>
          </button>
        )}
      </PopoverContent>
    </Popover>
  )
}
