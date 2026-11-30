import { Bar, Stage } from '../../kit'
import '../rp-shared/report.css'
import './improve.css'

// Email section (552 x 318): How to improve. The steps are the Needs
// attention categories with what to change; the contact row closes the card.
// Real words on the first two step titles and the contact row.
const STEPS = ['Product and market mix', 'Scale']

export default function RpImprove() {
  return (
    <Stage width={552} height={318} className="rp-look rp-improve">
      {() => (
        <section className="rp-card rim-card">
          <h2 className="rp-h2">How to improve</h2>
          <ol className="rim-steps">
            {STEPS.map((title) => (
              <li key={title} className="rim-step">
                <span className="rp-title">{title}</span>
                <Bar w="100%" h={6} tone={2} />
                <Bar w="72%" h={6} tone={2} />
              </li>
            ))}
          </ol>
          <div className="rim-contact">
            <div className="rim-contact-copy">
              <span className="rp-title">Need help improving your score?</span>
              <Bar w={220} h={6} tone={2} />
            </div>
            <span className="rim-button">Contact us</span>
          </div>
        </section>
      )}
    </Stage>
  )
}
