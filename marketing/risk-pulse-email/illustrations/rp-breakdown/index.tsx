import { Count, Roll, Stage } from '../../kit'
import { BandChip, Scale } from '../rp-shared/report'
import './breakdown.css'

// Email section (552 x 328), filmed as a GIF. Opens on October, steps back
// to September and forward again: the period rolls, then each area's marker
// settles on its score and the figure rolls with it, top to bottom. The loop
// ends where it began, on October.
// October is lib/risk-pulse/preview.json; September is the page's own previous
// month (mockMonth(1)), overall 3.8, so the hero's "+0.1 vs Sep 2026" holds.
const AREAS = [
  { name: 'Industry', sep: 4.3, oct: 4.33 },
  { name: 'Value Chain', sep: 3.2, oct: 3.18 },
  { name: 'Trade Network', sep: 3.7, oct: 3.75 },
  { name: 'Borrower', sep: 4.1, oct: 4.08 },
  { name: 'Transaction', sep: 3.8, oct: 3.89 },
]

type S = { month: 'Sep' | 'Oct'; settled: number }
const OCT: S = { month: 'Oct', settled: AREAS.length }
const one = (n: number) => n.toFixed(1)

export default function RpBreakdown() {
  return (
    <Stage<S>
      width={552}
      height={328}
      className="rp-look rp-breakdown"
      initial={OCT}
      poster={OCT}
      script={async (a) => {
        // Opens on October (the GIF's first frame), steps back to September,
        // then forward again: each turn is caused by the period changing.
        // Rows follow the period top to bottom: `settled` counts rows already on `month`.
        const turn = async (month: S['month']) => {
          a.set({ month, settled: 0 })
          await a.wait(450)
          for (let i = 1; i <= AREAS.length; i++) {
            a.set({ settled: i })
            await a.wait(240)
          }
        }
        await a.wait(2400)
        await turn('Sep')
        await a.wait(1400)
        await turn('Oct')
      }}
    >
      {(s) => (
        <section className="rp-card rbd-card">
          <header className="rbd-head">
            <h2 className="rp-h2">Breakdown</h2>
            <span className="rbd-period"><Roll>{`${s.month} 2026`}</Roll></span>
          </header>
          <ul className="rbd-list">
            {AREAS.map((area, i) => {
              const onMonth = i < s.settled ? s.month : s.month === 'Oct' ? 'Sep' : 'Oct'
              const score = onMonth === 'Oct' ? area.oct : area.sep
              return (
                <li key={area.name} className="rbd-row">
                  <span className="rp-title">{area.name}</span>
                  <Scale score={score} />
                  <BandChip score={score} />
                  <span className="rp-score"><Count value={Math.round(score * 10) / 10} format={one} /><small> / 5</small></span>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </Stage>
  )
}
