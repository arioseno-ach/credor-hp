# Payment Collection Onboarding Dialog — Transfer Requirement

## Purpose

Port the RiskPulse partner onboarding dialog pattern into a payment onboarding intro. Keep the reusable dialog interaction and animated three-scene layout; replace RiskPulse copy and visuals with the three approved payment USPs below. The primary action should continue into the existing payment setup flow.

This is an implementation handoff for another project. The source Vue files linked below are the code reference; the content block is the payment-specific edit surface.

## Source code to extract

Start from these files in this project:

- [`RiskPartnerOnboardingDialog.vue`](../../src/components/credor/risk-pulse/RiskPartnerOnboardingDialog.vue) — modal shell, editable highlights, active-scene state, progress rail, close behavior, CTA event, responsive layout.
- [`RiskPartnerDemoStage.vue`](../../src/components/credor/risk-pulse/RiskPartnerDemoStage.vue) — three animated visual scenes, scene timer, reduced-motion behavior, transitions.
- [`RiskConsentIllustration.vue`](../../src/components/credor/risk-pulse/RiskConsentIllustration.vue) and [`shared.ts`](../../src/components/credor/risk-pulse/shared.ts) — scene illustration and score-meter palette used by the current stage.
- [`partner-access.ts`](../../src/components/credor/risk-pulse/partner-access.ts) — the dialog only uses `ACCESS_DAYS` from this file; remove that dependency when moving to payment content.
- [`Dialog`](../../src/components/ui/dialog/) and [`Button.vue`](../../src/components/ui/button/Button.vue) — current accessible dialog and button primitives.

Current call sites show the intended parent contract:

- [`RiskPartnersPage.vue`](../../src/components/credor/risk-pulse/RiskPartnersPage.vue) binds `v-model:open` and handles `@browse`.
- [`CredorRiskPulsePage.vue`](../../src/components/credor/risk-pulse/CredorRiskPulsePage.vue) uses the same dialog for its contextual “How it works” entry point.

The animated stage imports RiskPulse-specific report data and assets. For a faithful visual port, copy the stage and its local dependencies; for payment onboarding, replace the stage data and visuals rather than retaining partner names, scores, consent, or risk-report content.

The current dialog’s source copy is: “Check partner scores before your next deal,” followed by an explanation about requesting a supplier or buyer’s Company Health score before offering credit terms. Its three source highlights are “Check any business partner,” “Consent-first and private,” and “90-day read-only access.” The current demo scenes show a partner request, the partner’s consent decision, and a granted score/report view. Replace those copy and scene contents with the payment content below.

The original dialog references these project assets: `/logo/logo-riskpulse.svg`, `/images/credor/partner-onboarding-bg.jpg`, `/icons/business-payments/credit-score.svg`, `/icons/privacy-security/security.svg`, `/icons/common-actions/visibility.svg`, `/icons/ui-actions/close.svg`, and `/icons/ui-actions/arrow-forward.svg`. They are source references only; verify the corresponding asset paths in the destination project before using them.

## Payment content to use

Keep this wording as supplied. Do not rewrite the three USP titles or descriptions during the port.

| Scene | Title | Description |
| --- | --- | --- |
| 1 | Buyers pay how they prefer | Send one link. Buyers pay by bank transfer (BCA, Mandiri or BRI virtual account) or by credit card. |
| 2 | Pay vendors from the invoice | Pay one purchase invoice, or many at once. Achilles sends the money to each vendor’s bank account. |
| 3 | 50,000 free transactions | Verified companies get 50,000 free transactions a month. |

The third USP must retain the “Verified companies” qualifier. Keep the second USP visibly about paying vendors; it is an outgoing payment benefit, not an incoming payment-collection step.

Suggested dialog heading and description, using copy already visible in the staging flow:

- Heading: **Payment collection**
- Description: **Send a request and track the status easily.**
- Primary action: **New Request payment**

## Editable Vue content block

In the extracted dialog, replace the `highlights` array with this payment content. Keep icon paths project-specific: reuse exact assets from the destination project, and omit an icon if no suitable asset exists.

```ts
const highlights = [
  {
    icon: '/icons/business-payments/credit-card.svg',
    title: 'Buyers pay how they prefer',
    body: 'Send one link. Buyers pay by bank transfer (BCA, Mandiri or BRI virtual account) or by credit card.',
  },
  {
    icon: '/icons/business-payments/receipt.svg',
    title: 'Pay vendors from the invoice',
    body: 'Pay one purchase invoice, or many at once. Achilles sends the money to each vendor’s bank account.',
  },
  {
    icon: '/icons/business-payments/redeem.svg',
    title: '50,000 free transactions',
    body: 'Verified companies get 50,000 free transactions a month.',
  },
] as const
```

These exact icon files exist in the current project; verify paths in the destination project before reuse. Replace the RiskPulse heading and description with the suggested payment copy above. Rename `handleBrowse` / the `browse` event to `handleStartPaymentSetup` / `startPaymentSetup`:

```ts
const emit = defineEmits<{ startPaymentSetup: [] }>()

function handleStartPaymentSetup() {
  open.value = false
  emit('startPaymentSetup')
}
```

The parent handles `@startPaymentSetup` by opening its existing payment setup drawer. Do not put the setup form inside the intro dialog.

## Interaction contract

1. Parent opens the dialog from the payment onboarding entry point. When it opens, select scene 1 (index `0`) so the buyer payment link USP is shown first.
2. One benefit is active at a time. Each benefit is a real button; clicking it immediately selects the matching visual scene and progress rail. Set `aria-pressed` to the active state.
3. While open, the animated stage advances through the three scenes every 6,500 ms. Reset the current scene timer when the user selects a different benefit. Stop timers when the dialog closes or unmounts; reset to the first scene on the next open.
4. Honor `prefers-reduced-motion`: show a stable scene, suppress nonessential animation and automatic cycling, and keep manual selection available.
5. The primary **New Request payment** action closes the intro and emits `startPaymentSetup`; the parent opens the existing **Unlock Payment feature** drawer. Closing the intro by the close button, Escape, or the dialog’s normal dismiss behavior must not open setup.
6. Keep the animation decorative and hidden from assistive technology. Keep the benefit titles and descriptions as normal readable dialog content.

### Payment scene mapping

- **Scene 1 — buyer payment link:** show a seller creating or sending one request link; show the buyer choosing BCA, Mandiri, or BRI virtual account, or credit card; finish with a paid / payment received state.
- **Scene 2 — vendor invoice payout:** show one or multiple purchase invoices being selected and payment distributed to each vendor’s bank account. Keep this visually distinct from buyer-to-seller collection.
- **Scene 3 — free monthly transactions:** show the 50,000 monthly transaction allowance with “Verified companies” visible alongside it. Do not imply the benefit applies before verification.

Use mock content only inside the decorative animation. Do not imply that clicking the animation sends a real payment or request.

## Existing payment flow observed in staging

Page opened: [Sales Transaction create](https://app.staging-achilles.id/transaction/v4/transaction/sale?taxPeriod=2026-12&action=create)

The page has Buyer, Transaction Detail, optional Documents, Payment collection, and a document preview. In Payment collection, the page says “Send a request and track the status easily,” lists “Receive the right amount,” “Flexible payment options,” and “Automatic reconciliation,” shows Visa, BCA, Mandiri, and BRI, and provides **New Request payment**.

Clicking **New Request payment** opens an **Unlock Payment feature** side drawer. The visible setup sections are Contact Person (PIC name, phone, email), NPWP (company and management tax ID photos), Business Details, and Business Data; each section shows completion status. The drawer includes a trust/certification panel and a sticky **Save** action. Keep this setup flow intact and treat the intro dialog as a short explanation before it.

## Layout, accessibility, and implementation constraints

- Preserve the source composition: readable copy and selectable benefits on the left; one animated stage on the right; one primary action; an accessible close button.
- Preserve the source’s responsive intent: two columns on wide screens, hide the visual stage on narrower screens, and let the CTA fill the available width on small screens.
- Use the destination project’s dialog, button, icon, logo, and token systems. Do not copy ACH CSS variables into a project that does not define them, and do not add raw colors or guessed asset paths.
- Keep visible keyboard focus. Use semantic dialog title/description, native buttons, and an accessible close label.
- Keep motion limited to scene changes and their progress indicator. Follow reduced-motion preferences.
- Keep payment setup, eligibility, document uploads, and saving in the existing drawer. The intro dialog must not collect personal, tax, bank, or company data.

## Acceptance criteria

- The dialog opens with the buyer payment-link benefit selected and matching scene visible.
- Selecting any USP updates its active styling, progress rail, and visual scene.
- Automatic cycling works while open and stops when closed; reduced-motion users can still select scenes manually.
- The primary CTA opens the existing payment setup drawer through the parent callback; dismissing the intro does not.
- All three supplied USP titles and descriptions are present verbatim, including the verification qualifier.
- No RiskPulse names, risk scores, consent copy, or credit-report claims remain in payment onboarding.

## ACH Design Read

Surface: first-use intro to payment collection from Sales Transaction create. Target user: finance or operations user preparing a sales transaction. Density: 2/10; friction: 2/5 for the intro and unchanged validated setup for the drawer; motion: 2/3, with reduced-motion support.
