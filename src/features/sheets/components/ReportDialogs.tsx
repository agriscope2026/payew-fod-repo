import { Loader2Icon, MessageSquareTextIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { errorMessage } from '@/lib/supabase'
import { useSetRemarks } from '../api'
import { typeInto } from '../model'
import { useOpenWorkbook } from '../workbook'
import { remarksColumn } from '../wfp'

/** A card opened in full. */
export function DetailDialog({
  eyebrow,
  title,
  description,
  onClose,
  children,
}: {
  eyebrow?: ReactNode
  title: string
  description?: ReactNode
  onClose: () => void
  children: ReactNode
}) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-[min(96vw,960px)]">
        <DialogHeader>
          {eyebrow && <div className="text-muted-foreground text-xs">{eyebrow}</div>}
          <DialogTitle className="pr-8 text-lg leading-snug">{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <div className="space-y-4">{children}</div>
      </DialogContent>
    </Dialog>
  )
}

/** Label and value pairs in a grid. */
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg border p-3 sm:grid-cols-3">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-muted-foreground text-xs">{label}</dt>
          <dd className="text-sm font-medium break-words tabular-nums">{value || '—'}</dd>
        </div>
      ))}
    </dl>
  )
}

export interface RemarkTarget {
  /** The WFP or Savings row the remarks belong to. */
  rowId: string
  fromSavings: boolean
  remarks: string
}

/**
 * Remarks for a card. They are kept in the Remarks column of the WFP (or Savings) row
 * the card comes from, so the WFP stays the one place everything is written. While
 * the WFP workbook has unsaved changes, the remarks join those changes instead.
 */
export function RemarksField({
  target,
  sheetIds,
  canEdit,
  label = 'Remarks',
  compact = false,
}: {
  target: RemarkTarget
  sheetIds: { WFP?: string; savings?: string }
  canEdit: boolean
  label?: string
  compact?: boolean
}) {
  const kind = target.fromSavings ? 'savings' : 'WFP'
  const where = target.fromSavings ? 'Savings' : 'WFP'
  const sheetId = sheetIds[kind]
  const workbook = useOpenWorkbook()
  const set = useSetRemarks()
  const [text, setText] = useState(target.remarks)
  const [editing, setEditing] = useState(!compact)
  const changed = text.trim() !== target.remarks.trim()
  const id = `remarks-${target.rowId}`

  const save = async () => {
    const unsaved = workbook?.working[kind]
    try {
      if (unsaved) {
        const row = unsaved.rows.findIndex((r) => r.id === target.rowId)
        const col = remarksColumn(unsaved)
        if (row < 0 || col === undefined) throw new Error(`This row is no longer in the ${where}.`)
        workbook!.setWorking(kind, typeInto(unsaved, row, col, text.trim()))
        toast.success(
          `Remarks added to your unsaved ${where} changes. Save the WFP workbook to keep them.`,
        )
      } else {
        await set.mutateAsync({ sheetId: sheetId!, rowId: target.rowId, remarks: text })
        toast.success(`Remarks saved in the ${where}`)
      }
      if (compact) setEditing(false)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  if (!canEdit || !sheetId) {
    return (
      <div className="space-y-1">
        <p className="text-muted-foreground text-xs">{label}</p>
        <p className="text-sm whitespace-pre-wrap">{target.remarks || '—'}</p>
      </div>
    )
  }
  if (!editing) {
    return (
      <div className="flex items-start gap-2">
        <p className="text-muted-foreground min-w-0 flex-1 text-xs whitespace-pre-wrap italic">
          {target.remarks || 'No remarks'}
        </p>
        <Button
          size="sm"
          variant="ghost"
          className="h-7 shrink-0 px-2 text-xs"
          onClick={() => setEditing(true)}
        >
          <MessageSquareTextIcon className="size-3.5" />
          {target.remarks ? 'Edit remarks' : 'Add remarks'}
        </Button>
      </div>
    )
  }
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-sm">
        {label}
      </Label>
      <Textarea
        id={id}
        rows={compact ? 2 : 3}
        maxLength={2000}
        value={text}
        placeholder="e.g. the beneficiary, what is pending, or who to follow up with"
        onChange={(e) => setText(e.target.value)}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs">
          Kept in the Remarks column of this row in the {where}.
        </p>
        <div className="flex gap-2">
          {compact && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setText(target.remarks)
                setEditing(false)
              }}
            >
              Cancel
            </Button>
          )}
          <Button size="sm" disabled={!changed || set.isPending} onClick={() => void save()}>
            {set.isPending && <Loader2Icon className="animate-spin" />} Save remarks
          </Button>
        </div>
      </div>
    </div>
  )
}
