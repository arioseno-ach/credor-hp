// Exports the Risk Pulse email illustrations from the stageshow playground.
//   node export.mjs <playground-url> <out-dir>
// Stills: one 2x PNG of each stage. Breakdown: a GIF stepped on the kit's
// virtual clock (embed mode), starting on its finished October frame, so
// clients that show only the first frame (Outlook desktop) still read it.
// Needs: the stageshow dev server running, playwright-core (stageshow's
// node_modules) and gifenc + pngjs (GIF_DEPS dir), passed via env paths.
import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'

const [base, out] = process.argv.slice(2)
if (!base || !out || !process.env.STAGESHOW_BROWSER || !process.env.GIF_DEPS) {
  console.error('usage: STAGESHOW_BROWSER=<stageshow>/scripts/browser.mjs GIF_DEPS=<dir with gifenc, pngjs> node export.mjs <playground-url> <out-dir>')
  process.exit(2)
}
const { launch } = await import(process.env.STAGESHOW_BROWSER)
const req = createRequire(join(process.env.GIF_DEPS, 'package.json'))
const { GIFEncoder, quantize, applyPalette } = req('gifenc')
const { PNG } = req('pngjs')
mkdirSync(out, { recursive: true })

const browser = await launch()
const page = await browser.newPage({ viewport: { width: 760, height: 600 }, deviceScaleFactor: 2 })

for (const id of ['hero', 'highlights', 'improve', 'teaser']) {
  await page.goto(`${base}/?capture=rp-${id}&still=1`)
  const stage = page.locator('.ss-stage').first()
  await stage.waitFor()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(400)
  await stage.screenshot({ path: join(out, `rp-${id}.png`), omitBackground: true })
  console.log(`png  rp-${id}.png`)
}

// GIF: drive the embed page's virtual clock with its own control messages.
const FPS_STEP = 6 // 60 fps clock, 6 steps per frame = 10 fps, keeps the GIF under 1 MB
// One loop of the script is 7100 ms; run 700 ms into the next loop's opening hold
// so the last row's marker and figure have settled before the GIF wraps.
const DURATION = 7800
await page.goto(`${base}/?embed=rp-breakdown`)
const stage = page.locator('.ss-stage').first()
await stage.waitFor()
await page.evaluate(() => document.fonts.ready)
// The page's timers and rAF are virtual here, so wait on the status message, never a timer.
const control = (data) => page.evaluate((d) => new Promise((resolve) => {
  const on = (e) => { if (e.data?.type === 'stageshow:status') { removeEventListener('message', on); resolve() } }
  addEventListener('message', on)
  postMessage({ type: 'stageshow:control', ...d }, location.origin)
}), data)
await control({ playing: false, visible: true })
const step = () => control({ step: true })
// Settle mounting and layout before frame 0.
for (let i = 0; i < 30; i++) await step()

const frames = []
const count = Math.round(DURATION / (1000 / 60) / FPS_STEP)
for (let f = 0; f < count; f++) {
  frames.push(PNG.sync.read(await stage.screenshot({ omitBackground: false })))
  for (let i = 0; i < FPS_STEP; i++) await step()
}
await browser.close()

const { width, height } = frames[0]
// One palette from a spread of frames, so colors don't flicker between frames.
const sample = new Uint8Array(width * height * 4 * 4)
;[0, count >> 2, count >> 1, (count * 3) >> 2].forEach((f, k) => sample.set(frames[f].data, k * width * height * 4))
const palette = quantize(sample, 64)
// Plays three times and rests on the finished October frame (WCAG 2.2.2: no endless motion).
const gif = GIFEncoder()
const delay = Math.round((1000 / 60) * FPS_STEP)
// Identical neighbours (the holds) become one longer frame.
const runs = []
for (const png of frames) {
  const last = runs.at(-1)
  if (last && Buffer.compare(last.png.data, png.data) === 0) last.delay += delay
  else runs.push({ png, delay })
}
runs.forEach(({ png, delay }, i) => gif.writeFrame(applyPalette(png.data, palette), width, height, { palette: i === 0 ? palette : undefined, delay, ...(i === 0 ? { repeat: 2 } : {}) }))
gif.finish()
console.log(`runs ${runs.length}`)
writeFileSync(join(out, 'rp-breakdown.gif'), gif.bytes())
// The finished October frame alone, for a static fallback.
writeFileSync(join(out, 'rp-breakdown.png'), PNG.sync.write(frames[0]))
console.log(`gif  rp-breakdown.gif  ${count} frames, ${(gif.bytes().length / 1024).toFixed(0)} KB, ${width}x${height}`)
