// Builds variant-a.html and variant-b.html from index.html (left untouched):
// a light-blue opening band with the hero rising out of it, a blurred
// score teaser before the closing block, and each variant's copy.
//   node make-variants.mjs   (run from marketing/risk-pulse-email/illustrations)
import { readFileSync, writeFileSync } from 'node:fs'

const base = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const CTA = 'Lihat skor bisnis saya sekarang'

const variants = {
  a: {
    subject: 'Seberapa sehat bisnis Anda? Cek gratis dengan RiskPulse',
    preheader: 'Satu skor dari data pajak Anda, lengkap dengan alasannya.',
    h1: 'Lihat kesehatan bisnis Anda dalam satu skor',
    lead: 'RiskPulse membaca data pajak dan transaksi perusahaan Anda. Hasilnya menunjukkan bagian yang sudah kuat dan yang perlu diperbaiki.',
    sections: {},
  },
  b: {
    subject: 'Kenali kekuatan bisnis Anda sebelum mengajukan pembiayaan',
    preheader: 'Laporan gratis dari data pajak Anda. Bukan keputusan kredit.',
    h1: 'Kenali kekuatan bisnis Anda sebelum ajukan pembiayaan',
    lead: 'Laporan RiskPulse menunjukkan apa yang mendukung skor bisnis Anda, dan apa yang bisa diperbaiki lebih dulu.',
    sections: {
      'Lihat aspek yang sudah kuat dan yang perlu perhatian': 'Lihat kekuatan dan catatan bisnis Anda',
      'Laporan memisahkan aspek yang mendukung skor dari aspek yang perlu Anda tinjau. Jadi, skor yang baik tidak menutupi catatan di bagian lain.':
        'Laporan memisahkan aspek yang mendukung skor dari aspek yang perlu Anda tinjau. Anda jadi tahu apa yang perlu dibenahi sebelum mengajukan pembiayaan.',
      'Bandingkan skor dengan bulan sebelumnya': 'Lihat area yang naik dan yang turun',
      'Ketahui apa yang perlu diperbaiki': 'Siapkan langkah perbaikan lebih dulu',
      'Jika butuh arahan, tim Credor siap membantu menyusun langkah yang sesuai dengan bisnis Anda.':
        'Tim Credor siap membantu jika Anda butuh arahan.',
    },
  },
}

const button = (content) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;"><tr>
      <td align="center" bgcolor="#005cff" style="border-radius:10px;padding:14px 24px;">
        <a href="https://www-credor.vercel.app/?utm_source=opmedia&amp;utm_medium=email&amp;utm_campaign=riskpulse_free_check&amp;utm_content=${content}#penilaian-risiko" style="display:inline-block;font-size:16px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">${CTA}</a>
      </td>
    </tr></table>`

const band = (v, heroImg) => `<!-- Opening band: a blue-50 field with the claim, the action and the product rising out of its bottom edge -->
  <tr><td class="pad" bgcolor="#f2f7ff" style="padding:32px 24px 0;background:#f2f7ff;">
    <h1 class="h1" style="margin:0;font-size:32px;line-height:38px;font-weight:700;letter-spacing:-0.5px;color:#262626;">${v.h1}</h1>
    <p style="margin:16px 0 0;font-size:16px;line-height:24px;color:#262626;">${v.lead}</p>
    ${button('hero')}
    <p style="margin:14px 0 0;font-size:13px;line-height:20px;color:#525252;">Gratis &middot; Skor 1 sampai 5 &middot; Akses data hanya baca</p>
    ${heroImg.replace('style="width:100%;max-width:552px;height:auto;background:#f2f7ff;border-radius:16px;"', 'style="width:100%;max-width:552px;height:auto;margin-top:32px;background:#f2f7ff;"')}
  </td></tr>
  <tr><td class="pad" style="padding:10px 24px 0;">
    <p style="margin:0;font-size:12px;line-height:16px;color:#737373;">Contoh laporan, bukan hasil penilaian bisnis Anda.</p>
  </td></tr>
`

// Closing: one blue card in reading order: the promise, the blurred score, what to prepare, then the one button.
const closing = () => `<!-- Closing: the reader's own score (blurred until their tax data is connected), what to prepare, the action -->
  <tr><td class="pad" style="padding:56px 24px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f2f7ff" style="background:#f2f7ff;border-radius:16px;">
      <tr><td style="padding:32px 24px;">
        <h2 style="margin:0;font-size:24px;line-height:30px;font-weight:700;letter-spacing:-0.3px;color:#262626;">Skor bisnis Anda tinggal satu langkah lagi</h2>
        <p style="margin:10px 0 0;font-size:16px;line-height:24px;color:#262626;">Hubungkan data pajak perusahaan, lalu lihat seberapa kuat bisnis Anda dan bagian mana yang bisa langsung diperbaiki. Gratis, tanpa komitmen pembiayaan.</p>
        <img class="fluid" src="img/rp-teaser.png" width="504" height="310" alt="Gambar skor yang diburamkan. Hubungkan data pajak untuk membuka skor bisnis Anda." style="display:block;width:100%;max-width:504px;height:auto;margin-top:16px;background:#f2f7ff;">
        <p style="margin:16px 0 0;font-size:14px;line-height:22px;color:#525252;"><strong style="color:#262626;">Yang perlu disiapkan:</strong> NPWP dan akun pajak perusahaan. Kami hanya membaca datanya, dan Anda bisa mencabut akses kapan saja. Indikator yang datanya belum cukup tidak dihitung dan ditandai di laporan.</p>
        ${button('closing')}
      </td></tr>
    </table>
  </td></tr>

  `

function cut(html, from, to) {
  const i = html.indexOf(from)
  const j = html.indexOf(to, i)
  if (i < 0 || j < 0) throw new Error(`anchor missing: ${from} / ${to}`)
  return [html.slice(0, i), html.slice(i, j), html.slice(j)]
}
function swap(html, a, b) {
  if (!html.includes(a)) throw new Error(`text missing: ${a.slice(0, 60)}`)
  return html.split(a).join(b)
}

for (const [key, v] of Object.entries(variants)) {
  let h = base
  h = h.replace(/<title>[^<]*<\/title>/, `<title>${v.subject}</title>`)
  h = h.replace('<!--\n  RiskPulse marketing email.', `<!--\n  Variant ${key.toUpperCase()}. Subject: ${v.subject}\n  Preheader: ${v.preheader}\n\n  RiskPulse marketing email.`)
  h = h.replace(/(<div style="display:none;[^>]*>)[^&<]*/, `$1${v.preheader}`)
  // Opening: replace the white hero (headline through hero caption) with the band.
  const [head, hero, rest] = cut(h, '<!-- Hero:', '<!-- Section: strengths')
  const heroImg = hero.match(/<img class="fluid" src="img\/rp-hero\.png"[^>]*>/)[0]
  h = head + band(v, heroImg) + '\n  ' + rest
  // The logo sits inside the band, so the blue starts at the shell's rounded top instead of under a white strip.
  h = swap(h, '<tr><td class="pad" style="padding:28px 24px 0;">\n    <img src="img/logo-credor.png"', '<tr><td class="pad" bgcolor="#f2f7ff" style="padding:28px 24px 0;background:#f2f7ff;border-radius:16px 16px 0 0;">\n    <img src="img/logo-credor.png"')
  // The closing card replaces the old teaser and the NPWP box.
  { const [pre, , post] = cut(h, '<!-- Getting started:', '<!-- Guardrail'); h = pre + closing() + post }
  for (const [a, b] of Object.entries(v.sections)) h = swap(h, a, b)
  writeFileSync(new URL(`../variant-${key}.html`, import.meta.url), h)
  console.log(`variant-${key}.html  ${h.length} bytes`)
}
