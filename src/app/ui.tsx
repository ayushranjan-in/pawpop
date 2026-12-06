// Small shared pieces for the PawPop system's views.
import type { ReactNode } from 'react'

export const IMG = (file: string) => `${import.meta.env.BASE_URL}game/${file}`

export function Card({ children, tone, onClick }: { children: ReactNode; tone?: 'brand' | 'soft' | 'warn' | 'ok'; onClick?: () => void }) {
  const cls = `s-card ${tone ? `s-card-${tone}` : ''} ${onClick ? 's-card-tap' : ''}`
  return onClick ? (
    <button className={cls} onClick={onClick}>{children}</button>
  ) : (
    <div className={cls}>{children}</div>
  )
}

export function Kicker({ children }: { children: ReactNode }) {
  return <p className="s-kicker">{children}</p>
}

export function Pill({ children, tone }: { children: ReactNode; tone?: 'ok' | 'warn' | 'soft' | 'brand' }) {
  return <span className={`s-pill ${tone ? `s-pill-${tone}` : ''}`}>{children}</span>
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="s-field">
      <span>{label}</span>
      {children}
    </label>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="s-empty">{children}</p>
}

export function Stamp({ kind }: { kind: 'first' | 'birthday' }) {
  return kind === 'first' ? (
    <span className="s-stamp s-stamp-first"><b>First Sniff</b><small>Free · first 30 days</small></span>
  ) : (
    <span className="s-stamp s-stamp-birthday"><b>Birthday<br />Sniff</b><small>One year</small></span>
  )
}
