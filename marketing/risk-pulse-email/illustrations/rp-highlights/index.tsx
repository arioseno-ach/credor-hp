import { Bar, Stage } from '../../kit'
import { BandChip, Scale } from '../rp-shared/report'
import './highlights.css'

// Email section (552 x 300): What's working and Needs attention as two
// report cards, the second in front and lower, both running off the bottom.
// Real words only on each card's heading and its first factor.
function Factor({ title, score }: { title: string; score: number }) {
  return (
    <div className="rhl-factor">
      <div className="rhl-row">
        <span className="rp-title">{title}</span>
        <span className="rp-score">{score.toFixed(1)}<small> / 5</small></span>
      </div>
      <BandChip score={score} />
      <Scale score={score} />
      <Bar w={92} h={6} tone={2} />
    </div>
  )
}

function Filler() {
  return (
    <div className="rhl-filler">
      <Bar w={148} h={7} tone={3} />
      <Bar w="100%" h={4} tone={2} />
    </div>
  )
}

export default function RpHighlights() {
  return (
    <Stage width={552} height={300} className="rp-look rp-highlights">
      {() => (
        <>
          <section className="rp-card rhl-card rhl-card--back">
            <h2 className="rp-h2">What's working</h2>
            <Factor title="Identity, registration and legal status" score={5} />
            <Filler />
          </section>
          <section className="rp-card rhl-card rhl-card--front">
            <h2 className="rp-h2">Needs attention</h2>
            <Factor title="Product and market mix" score={2} />
            <Filler />
          </section>
        </>
      )}
    </Stage>
  )
}
