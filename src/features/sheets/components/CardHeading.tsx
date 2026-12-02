import type { ReactNode } from 'react'

/**
 * The top of a card, in three clear levels: what kind of thing it is (small, coloured),
 * its name (bold), and a line of context (muted). An amount or badge can sit on the right.
 */
export function CardHeading({
  kicker,
  title,
  subtitle,
  aside,
}: {
  kicker: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  aside?: ReactNode
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-primary flex min-w-0 items-center gap-1.5 text-[11px] font-semibold tracking-wide uppercase">
          {kicker}
        </p>
        <h3 className="text-foreground mt-0.5 line-clamp-3 text-[15px] leading-snug font-semibold">
          {title}
        </h3>
        {subtitle && (
          <p className="text-muted-foreground mt-0.5 line-clamp-2 text-xs leading-snug">
            {subtitle}
          </p>
        )}
      </div>
      {aside && <div className="shrink-0 text-right">{aside}</div>}
    </div>
  )
}

/** An amount at the right of a card heading. */
export function CardAmount({ label, value }: { label: string; value: string }) {
  return (
    <>
      <p className="text-muted-foreground text-[11px]">{label}</p>
      <p className="text-base font-semibold tabular-nums">{value}</p>
    </>
  )
}
