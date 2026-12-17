import type { ReactNode } from 'react'

import type { Tone } from './menteeFormat'

import '../../styles/mentee-ui.scss'

// The building blocks every mentee page is made of.

interface PageHeaderProps {
  eyebrow?: string | null
  title: string
  subtitle: string
  actions?: ReactNode
}

export function PageHeader({ eyebrow, title, subtitle, actions }: PageHeaderProps) {
  return (
    <header className="mws-page__header">
      <div>
        {eyebrow && <span className="mws-page__eyebrow">{eyebrow}</span>}
        <h1 className="mws-page__title">{title}</h1>
        <p className="mws-page__subtitle">{subtitle}</p>
      </div>
      {actions && <div className="mws-page__actions">{actions}</div>}
    </header>
  )
}

interface KpiProps {
  icon: ReactNode
  label: string
  value: ReactNode
  sub?: string
  children?: ReactNode
}

export function Kpi({ icon, label, value, sub, children }: KpiProps) {
  return (
    <article className="mws-kpi">
      <span className="mws-kpi__label">
        <span className="mws-kpi__icon" aria-hidden="true">
          {icon}
        </span>
        {label}
      </span>
      <strong className="mws-kpi__value">{value}</strong>
      {sub && <p className="mws-kpi__sub">{sub}</p>}
      {children}
    </article>
  )
}

// "3 / 4" with the total in smaller type.
export function OutOf({ value, total }: { value: number; total: number }) {
  return (
    <>
      {value}
      <small>/ {total}</small>
    </>
  )
}

interface PanelProps {
  id: string
  title: string
  count?: ReactNode
  action?: ReactNode
  children: ReactNode
}

export function Panel({ id, title, count, action, children }: PanelProps) {
  return (
    <section className="mws-panel" aria-labelledby={id}>
      <div className="mws-panel__header">
        <h2 id={id} className="mws-panel__title">
          {title}
          {count !== undefined && count !== null && <span className="mws-panel__count">{count}</span>}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}


export function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`mws-status mws-status--${tone}`}>{children}</span>
}

interface BarProps {
  value: number
  label: string
  tone?: 'blue' | 'red' | 'green'
  // A line across the bar, e.g. the pass mark.
  mark?: number
}

export function Bar({ value, label, tone = 'blue', mark }: BarProps) {
  const width = Math.max(0, Math.min(100, value))
  return (
    <div
      className="mws-bar"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(width)}
    >
      <div className={`mws-bar__fill${tone === 'blue' ? '' : ` mws-bar__fill--${tone}`}`} style={{ width: `${width}%` }} />
      {mark !== undefined && <span className="mws-bar__mark" style={{ left: `${Math.min(100, mark)}%` }} />}
    </div>
  )
}

export function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div className="mws-progress">
      <Bar value={value} label={label} />
      <span>{Math.round(value)}%</span>
    </div>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mws-empty">
      <strong>{title}</strong>
      {children}
    </div>
  )
}
