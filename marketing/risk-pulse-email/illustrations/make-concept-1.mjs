// Builds concept-1-temuan.html ("Satu temuan") from variant-a.html: same shell, header,
// teaser, guardrail and footer; the body is one finding from the sample report.
//   node make-concept-1.mjs   (run after make-variants.mjs)
import { readFileSync, writeFileSync } from 'node:fs'
const src = readFileSync(new URL('../variant-a.html', import.meta.url), 'utf8')
const subject = 'Berapa persen pembelian Anda bergantung pada satu pemasok?'
const pre = 'Satu angka dari data pajak bisa menunjukkan risiko yang tidak terlihat.'
const closing = src.slice(src.indexOf('<!-- Closing:'), src.indexOf('<!-- Guardrail'))
const body = `<!-- Finding: one number from the sample report, what it means, then the reader's own blurred score -->
  <tr><td class="pad" bgcolor="#f2f7ff" style="padding:32px 24px 40px;background:#f2f7ff;">
    <p style="margin:0;font-size:14px;line-height:20px;font-weight:600;color:#005cff;">Temuan dari laporan contoh</p>
    <p class="big" style="margin:12px 0 0;font-size:72px;line-height:76px;font-weight:700;letter-spacing:-2px;color:#262626;font-variant-numeric:tabular-nums;">73%</p>
    <h1 class="h1" style="margin:8px 0 0;font-size:28px;line-height:34px;font-weight:700;letter-spacing:-0.5px;color:#262626;">nilai pembelian datang dari satu pemasok</h1>
    <p style="margin:16px 0 0;font-size:16px;line-height:24px;color:#262626;">Jika pemasok itu terlambat kirim atau menaikkan harga, hampir tiga perempat pasokan ikut terdampak. Angka seperti ini jarang terlihat dari laporan keuangan biasa.</p>
  </td></tr>
  <tr><td class="pad" style="padding:10px 24px 0;">
    <p style="margin:0;font-size:12px;line-height:16px;color:#737373;">Contoh laporan, bukan hasil penilaian bisnis Anda.</p>
  </td></tr>

  ${closing}`
let h = src.replace(/<title>[^<]*<\/title>/, `<title>${subject}</title>`)
h = h.replace(/Variant A\. Subject: .*\n  Preheader: .*/, `Concept 1, Satu temuan. Subject: ${subject}\n  Preheader: ${pre}`)
h = h.replace(/(<div style="display:none;[^>]*>)[^&<]*/, `$1${pre}`)
const i = h.indexOf('<!-- Opening band'), j = h.indexOf('<!-- Guardrail')
if (i < 0 || j < 0) throw new Error('anchor missing')
h = h.slice(0, i) + body + h.slice(j)
h = h.replace('utm_campaign=riskpulse_free_check', 'utm_campaign=riskpulse_finding')
if (!h.includes('73%') || !h.includes('rp-teaser.png') || !h.includes('OJK')) throw new Error('content missing')
writeFileSync(new URL('../concept-1-temuan.html', import.meta.url), h)
console.log(`concept-1-temuan.html  ${h.length} bytes`)
