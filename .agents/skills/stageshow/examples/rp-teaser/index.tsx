import { Bar, Stage } from '../../kit'
import { BandChip, Gauge } from '../rp-shared/report'
import './teaser.css'

// Email teaser (552 x 340): the reader's own score card, blurred, so the
// figure is something they open the report to see. The card pins at one
// gutter and runs off the bottom; the only words are the title and the pill
// that says when the score appears. The blurred figure is a placeholder.
export default function RpTeaser() {
  return (
    <Stage width={552} height={340} className="rp-look rp-teaser">
      {() => (
        <section className="rp-card rt-card">
          <div className="rt-head">
            <h2 className="rp-h2">Skor bisnis Anda</h2>
            <Bar w={150} h={6} tone={2} />
          </div>
          <div className="rt-body">
            <div className="rt-dial" aria-hidden="true">
              <Gauge score={3.6} />
              <div className="rt-figure">3.6<small> / 5</small></div>
              <div className="rt-band"><BandChip score={3.6} /></div>
            </div>
            <div className="rt-lines" aria-hidden="true">
              <Bar w="100%" h={8} tone={3} />
              <Bar w="86%" h={8} tone={3} />
              <Bar w="100%" h={6} tone={2} />
              <Bar w="70%" h={6} tone={2} />
            </div>
          </div>
          <span className="rt-pill">Lihat skor Anda sekarang, gratis</span>
        </section>
      )}
    </Stage>
  )
}
