import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { Breadcrumb, BreadcrumbItem } from '@carbon/react'

// The parts of an opened record: the way back, the heading and its facts.

// A link that opens something in the same page, so it is a button.
export function RecordLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return <button type="button" className="cds--link" onClick={onClick}>{children}</button>
}

// The last step is the open record itself, so it is not a link.
export function Trail({ steps }: { steps: { label: string; onClick: () => void }[] }) {
  return (
    <Breadcrumb noTrailingSlash aria-label="Way back">
      {steps.map((step, index) => {
        const isCurrent = index === steps.length - 1
        return (
          <BreadcrumbItem key={`${index}-${step.label}`} isCurrentPage={isCurrent}>
            {isCurrent ? step.label : <RecordLink onClick={step.onClick}>{step.label}</RecordLink>}
          </BreadcrumbItem>
        )
      })}
    </Breadcrumb>
  )
}

export function Facts({ facts }: { facts: [string, ReactNode][] }) {
  return (
    <dl className="county-page__facts">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || 'Not recorded'}</dd>
        </div>
      ))}
    </dl>
  )
}

export function DetailHeader({ title, subtitle, tag, action }: { title: string; subtitle?: string; tag?: ReactNode; action?: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)

  // Start at the top, and let a screen reader say what was opened.
  useEffect(() => heading.current?.focus(), [])

  return (
    <header className="county-page__header">
      <div>
        <div className="county-page__title">
          <h1 ref={heading} tabIndex={-1}>{title}</h1>
          {tag}
        </div>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </header>
  )
}
