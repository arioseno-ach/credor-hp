# RiskPulse email: rehearsal notes

## What's here
- `index.html`: the email. 600px table layout with inline styles, about 10 KB. No scripts and no `data:` URIs.
- `img/`: images at 2x.
  - `rp-hero.png`, `rp-highlights.png` and `rp-improve.png` are stills.
  - `rp-breakdown.gif` is about 830 KB. September is the page's own previous month (overall 3.8), so it agrees with the hero's +0.1. It runs at 10 fps and about 7.8 s. It plays 3 times and stops on October. Its first frame is the finished October state.
  - `rp-breakdown.png` is that same frame as a static fallback.
  - `logo-credor.png` is the Credor lockup, rasterized from `public/logo/`.
- `illustrations/`: the stageshow source for each image, plus `export.mjs`.

## Re-filming
1. Copy the `rp-*` folders into `.agents/skills/stageshow/examples/`.
2. Start the `stageshow` launch config (port 5190).
3. Run the export from the stageshow folder:

```bash
STAGESHOW_BROWSER="$PWD/scripts/browser.mjs" GIF_DEPS=<dir with gifenc + pngjs> node <repo>/marketing/risk-pulse-email/illustrations/export.mjs http://127.0.0.1:5190 <repo>/marketing/risk-pulse-email/img
```

## Gold examples copied
- `static-card`: the crop, the well, and one gutter on every edge.
- `choreography`: the breakdown's roll and settle.

## Checks run
- stageshow `film.mjs --gate` on all four illustrations: `rehearsal passed`.
  - The breakdown keeps one informational line: the Count digit reel "appears with no entrance". That reel is the kit's own Count, clipped to a single figure.
- design-taste `lint.mjs` on `index.html`: 0 FAIL, 1 WARN.
  - The WARN is `default-font`. Inter is the Credor body face, kept on purpose.
- Screenshots at 600px and at 390px.
  - Also checked with images blocked: alt text and the blue-50 background hold each image's place.
  - Also checked at 390px with the `<style>` block removed: no horizontal scroll.

## Reviewer pass (fixed)
- Email layout:
  - A sample caption now sits under every image.
  - The CTA button's padding moved to the table cell, so it renders in Outlook.
  - Inline `max-width` lets the email fit narrow screens without the media query.
  - The preheader has padding, so the inbox preview stops before the body text.
- GIF loop is limited to 3 plays (WCAG 2.2.2).
- Band thresholds are copied from `scoreBandIndex` in `src/lib/risk-pulse/index.ts`.
- Export script: the debug write is gone, and it checks its environment variables first.
- The window title is "RiskPulse", and the copy got small edits.

## Plan deviations
- The GIF runs at 10 fps for about 7.8 s, against the plan's 12 to 15 fps and 3 to 4 s.
  - The two holds keep the change readable.
  - 10 fps keeps the file under 1 MB.
- `logo-riskpulse.svg` isn't used. The header carries only the Credor lockup.
- The improve image shows the steps and the contact row, not a data connection status. The connection terms are in the email copy instead.

## Open questions
- The breakdown heading now says "Bandingkan skor dengan bulan sebelumnya" and no longer promises a monthly refresh. Confirm how often the free check updates before adding that claim back.
- The logo is a dark lockup on transparent. It may nearly disappear in a dark-mode client that darkens the white shell.

## Not checked
- design-taste `inspect.mjs`: its page checks (motion count, picture floor, scroll scenes) don't apply to an email.
- No ESP send, Litmus or Email on Acid run.
- No real render in Outlook, the Gmail app or Apple Mail.
- No test of dark-mode inversion in a real client.

## Before sending
- Host `img/` and swap the relative `src` values for absolute URLs.
- Set the ESP's unsubscribe link in place of `{{unsubscribe_url}}`.
- The CTA and WhatsApp links are carried over from v6 (`www-credor.vercel.app`). Confirm they are the production URLs.
- The access line ("hanya untuk dibaca dan bisa dicabut kapan saja") comes from v6. Confirm it with product.

## Variants (A and B)
- `variant-a.html` (insight) and `variant-b.html` (before applying for financing) are generated from `index.html` by `illustrations/make-variants.mjs`. `index.html` itself is unchanged.
- Each variant changes four things:
  - a blue-50 opening band, with the hero rising out of its bottom edge;
  - a fact line under the button;
  - the button "Cek skor bisnis saya";
  - a blurred score teaser (`img/rp-teaser.png`, stageshow `rp-teaser`, gate passed) before the closing block.
- Checked:
  - lint shows 0 FAIL;
  - every H1 stays at 2 lines at 390px and at 600px;
  - no horizontal scroll;
  - the sample caption, the OJK line and the credit-decision line are present in both files.
- The subject and preheader for each variant are in the comment at the top of its file.
