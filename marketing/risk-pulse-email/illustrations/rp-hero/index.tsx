import { Bar, Stage, Text, Window } from '../../kit'
import { BandChip, Gauge } from '../rp-shared/report'
import './hero.css'

// Email hero (552 x 368, filmed at 2x). The Verdict tab of the Risk Pulse
// report: the window is pinned top-left at one gutter and runs off the right
// and bottom; real words only on the title, the score and the verdict.
export default function RpHero() {
  return (
    <Stage width={552} height={368} className="rp-look rp-hero">
      {() => (
        <Window title="RiskPulse" className="rh-window">
          <div className="rh-page">
            <div className="rh-head">
              <div className="rh-title">Your Company Health</div>
              <Text filler tone={2} style={{ fontSize: 12 }}>PT Maju Sejahtera Indonesia · Last update: 30 Oct 2026</Text>
            </div>
            <div className="rh-tabs">
              <span className="rh-tab rh-tab--on">Verdict</span>
              <Bar w={58} h={6} tone={2} />
              <Bar w={64} h={6} tone={2} />
              <Bar w={72} h={6} tone={2} />
            </div>
            <div className="rh-verdict">
              <div className="rh-dial">
                <Gauge score={3.85} />
                <div className="rh-figure">
                  3.9<small> / 5</small>
                </div>
                <div className="rh-band"><BandChip score={3.85} /></div>
              </div>
              <div className="rh-copy">
                <p className="rh-claim">Solid foundations, held back by small scale and one dominant supplier.</p>
                <div className="rh-lines">
                  <Bar w="100%" h={6} tone={2} />
                  <Bar w="92%" h={6} tone={2} />
                  <Bar w="64%" h={6} tone={2} />
                </div>
                <p className="rh-delta"><b>+0.1 vs Sep 2026</b></p>
              </div>
            </div>
          </div>
        </Window>
      )}
    </Stage>
  )
}
