import type { CSSProperties } from 'react'
import './report.css'

// Risk Pulse report parts, drawn after src/components/credor/risk-pulse/*.vue.
// Colors are the resolved Credor primitives (src/styles/tokens/primitives.css);
// a React stage can't read the Vue app's CSS variables.

export const BANDS = ['Poor', 'Fair', 'Good', 'Very Good', 'Excellent'] as const
const STRONG = ['#ef4444', '#f97316', '#eab308', '#84cc16', '#22c55e']
const MUTED = ['#fecaca', '#fed7aa', '#fde68a', '#d9f99d', '#bbf7d0']

/** Bands are fifths of 1-5; explicit thresholds as in lib/risk-pulse, so 3.4 lands in Very Good (no float drift). */
export function bandIndex(score: number) {
  const r = Math.round(score * 10) / 10
  return r < 1.8 ? 0 : r < 2.6 ? 1 : r < 3.4 ? 2 : r < 4.2 ? 3 : 4
}
export const ratio = (score: number) => Math.min(1, Math.max(0, (Math.round(score * 10) / 10 - 1) / 4))

export function BandChip({ score }: { score: number }) {
  const i = bandIndex(score)
  return (
    <span className="rp-chip" style={{ '--band-bg': MUTED[i], '--band-dot': STRONG[i] } as CSSProperties}>
      <span className="rp-chip__dot" />
      {BANDS[i]}
    </span>
  )
}

/** The five-band scale with a marker at the score (RiskScoreHead's bar). */
export function Scale({ score, className }: { score: number; className?: string }) {
  return (
    <span className={`rp-scale${className ? ` ${className}` : ''}`}>
      {MUTED.map((c) => <span key={c} className="rp-scale__band" style={{ background: c }} />)}
      <span className="rp-scale__marker" style={{ left: `${ratio(score) * 100}%` }} />
    </span>
  )
}

/** The semicircle gauge, same geometry as RiskGauge.vue: 240 x 132, r 100. */
export function Gauge({ score }: { score: number }) {
  const step = Math.PI / 5
  const gap = 0.05
  const at = (a: number) => ({ x: 120 + 100 * Math.cos(a), y: 120 - 100 * Math.sin(a) })
  const m = at(Math.PI * (1 - ratio(score)))
  return (
    <svg className="rp-gauge" viewBox="0 0 240 132" aria-hidden="true">
      {STRONG.map((c, i) => {
        const s = at(Math.PI - i * step - (i === 0 ? 0 : gap / 2))
        const e = at(Math.PI - (i + 1) * step + (i === 4 ? 0 : gap / 2))
        return <path key={c} d={`M ${s.x} ${s.y} A 100 100 0 0 1 ${e.x} ${e.y}`} stroke={c} strokeWidth={16} fill="none" />
      })}
      <circle cx={m.x} cy={m.y} r={9} fill="#fff" stroke="#262626" strokeWidth={3} />
    </svg>
  )
}
