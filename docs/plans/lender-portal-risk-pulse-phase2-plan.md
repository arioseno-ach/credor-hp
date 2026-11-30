# Plan: Phase 2 - Integrate Risk Pulse into Credor Lender Portal

> **Phase 2 Goal**: Embed Achilles **Risk Pulse** (1.0–5.0 five-band company health scoring) across the four moments where lenders make credit decisions — **Pre-Claim Triage**, **Underwriting & Offer Structuring**, **Executive Risk Review**, and **Post-Disbursement Portfolio Monitoring** — by reusing existing Risk Pulse primitives (`RiskGauge`, `RiskScoreHead`, `RiskBandChip`, `RiskBlurredScore`, `RiskFactorRow`, `RiskIndicatorList`) and extending the Phase 1 Lender Portal store.
>
> **Prerequisite (Completed)**: Phase 1 Lender Portal merged in PR #6 ([lender-portal-recreation-plan.md](./lender-portal-recreation-plan.md), [credor-lender-ia.md](./credor-lender-ia.md)).

---

## 1. Scoring Scale, Reuse & Privacy Guardrails

- **Single Scale Across Ecosystem**: Reuse the existing 1.0–5.0 scale (one decimal, five bands: `Poor`, `Fair`, `Good`, `Very Good`, `Excellent`) from `src/lib/risk-pulse/index.ts` (`roundScore`, `formatScore`, `scoreBandIndex`) and `src/components/credor/risk-pulse/shared.ts` (`bandFor`).
- **Component Reuse First**: Reuse `RiskBandChip.vue`, `RiskBlurredScore.vue`, `RiskGauge.vue`, `RiskScoreHead.vue`, `RiskFactorRow.vue`, `RiskIndicatorList.vue`, and `RiskAreaTable.vue` instead of building duplicate score visualizations.
- **Privacy & Consent Guardrails**:
  - **Unclaimed / Masked Leads**: Protect borrower identity before claim by showing a **band-only** Risk Pulse preview (or summary without underlying indicators) on `Potential Leads`, unlocking the full score, monthly delta, highlights, and breakdown once claimed.
  - **Counterparty Risk Pulse**: Respect Achilles' consent model. Counterparties with shared consent show their live `RiskBandChip` + score; unshared counterparties render `RiskBlurredScore` with a simulated `Request score` action (never fabricating or exposing unconsented scores).
  - **Fraud-Check Category Rule**: Consistent with `docs/design-system/components.md`, any fraud-check category shows its category score only and never lists underlying indicators.
- **Copy & Financial Rules**: English UI copy matching Phase 1, `tabular-nums` for scores/deltas/currency, zero em dashes, tokens only (`src/styles/tokens/`), and icons strictly from `public/icons/`.

---

## 2. Touchpoint-by-Touchpoint Integration Spec

### T1. Pre-Claim Triage - `Leads` Table & `Lead Detail` Drawer
- **Files**: `src/components/lender/LenderLeadsPage.vue`, `src/components/lender/LenderLeadDrawer.vue`
- **Leads Table**:
  - Add a **Risk Pulse** column right next to `Business Scale` / `Estimated Loan`:
    - On `Potential Leads` (unclaimed): render `RiskBandChip` (band-only preview) with muted hint `Full score after claim`.
    - On `Claimed Leads` & `Rejected Leads`: render `RiskBandChip` + 1-decimal score (e.g., `Very Good` `4.2`) and compact trend indicator (`+0.3` / `-0.4` vs previous month).
  - Add a **Risk Band** dropdown filter (`All Risk Bands`, `Excellent`, `Very Good`, `Good`, `Fair`, `Poor`) beside the existing `Loan Type` filter.
- **`Lead Detail` Slide-Over Drawer**:
  - Add a compact **Risk Pulse Preview** block inside `Borrower Summary` directly above `Claim lead` / `View detail`:
    - *Unclaimed*: Band chip + 1-sentence high-level profile note + lock note explaining that full indicators and counterparty score unlock after claiming.
    - *Claimed / Rejected*: Band chip, 1-decimal score, monthly delta, and top 1 strength + top 1 watch-out signal.

### T2. Underwriting & Offer Structuring - `Detail` Header, Offer Sidebar & Counterparty Risk
- **Files**: `src/components/lender/LenderLeadDetailPage.vue`, `src/components/lender/LenderOfferSidebar.vue`
- **Persistent Top Identity Summary Card**:
  - Pin a compact **Risk Pulse** summary pill (`RiskBandChip`, 1-decimal score, and monthly delta) next to `Company`, `Industry`, and `Location` so credit health stays visible while switching between `Borrower Summary`, `Loan Details`, and `RiskPulse`.
  - Clicking the pill switches directly to the `RiskPulse` tab (when unlocked).
- **Right Offer Sidebar (Paired with `Pefindo checking`)**:
  - Above the offer pricing fields (on Claimed leads), insert a compact **Risk Pulse Snapshot** card showing:
    - Borrower overall score + band + monthly trend.
    - Top positive signal and top watch-out signal (if any).
    - Quick link `View full RiskPulse` that switches the left workspace to the `RiskPulse` tab.
- **Counterparty Risk Pulse inside `Loan Details` Tab**:
  - Next to `Counterparty` & `NPWP` inside the `Loan Summary` card, add a **Counterparty Risk Pulse** row (especially relevant for AR Invoice Financing where repayment depends on the buyer):
    - *Unclaimed*: Locked state (`Available after claiming this lead`).
    - *Claimed / Active (Shared)*: `RiskBandChip` + score + 1-line payment reliability note + `View summary` popover/expandable detail.
    - *Claimed / Active (Not Shared)*: `RiskBlurredScore` + `Request consent` button (simulated in-memory flow: transitions to `Pending consent` with snackbar confirmation, plus an optional prototype `Simulate approval` helper or instant demo toggle).

### T3. Executive-First `RiskPulse` Tab on Detail Page
- **Files**: New `src/components/lender/LenderRiskPulseTab.vue` (replaces Phase 1 placeholder inside `LenderLeadDetailPage.vue`)
- **Structure** (reusing Risk Pulse components instead of staging's wall of 10+ raw tables):
  1. **Verdict Header**: `RiskGauge` (1–5 scale), overall band chip, 1-line credit verdict, reporting month selector (switches between 2–3 monthly snapshots), and `vs. previous month` delta.
  2. **Highlights Pair (2-column responsive grid)**:
     - `What's working` (top 2 positive areas with strongest indicator via `RiskFactorRow` / compact `RiskIndicatorList`).
     - `Needs attention` (top 2 watch-out areas / early warning flags).
  3. **Expandable Area Breakdown**: Accordion by Risk Pulse area using `RiskScoreHead` (title, score, band chip, bar, monthly delta) and indented category rows + paged `RiskIndicatorList` (fraud-check category shows score only, never lists indicators).
  4. **Counterparty & Trade Concentration Summary**: Compact `Top Counterparties` table (ranked by DPP share, invoice count, risk band) + collapsible `Monthly Trend` snapshot table.
- **Unclaimed State**: Keep `RiskPulse` tab locked/hidden until claimed (matching Phase 1 & staging).

### T4. Post-Disbursement Early-Warning Monitoring - `Active Loans`
- **Files**: `src/components/lender/LenderLoansPage.vue`, `src/components/lender/LenderLoanDrawer.vue`, `src/components/lender/LenderOfferSidebar.vue` (active loan state)
- **Portfolio Watchlist KPI & Filter**:
  - Extend the KPI strip on `Active Loans` with a **Risk Watchlist** KPI card (count of active borrowers whose score dropped by >= 0.4 or dropped >= 1 band since disbursement, or currently in `Fair`/`Poor` band) — clicking the card or a clean `All Loans` / `Risk Watchlist` filter pill narrows the table to at-risk loans.
- **Active Loans Table**:
  - Add a **Risk Pulse** column showing current `RiskBandChip` + score + delta since disbursement (e.g., `3.2` `-0.6`), with clear visual emphasis when downgraded.
- **`Loan Details` Drawer & Active Loan Detail Sidebar**:
  - Show an **At Disbursement vs. Current Risk Pulse** comparison block above `Overdue Summary` (disbursement score, current score, delta, and primary reason for any downgrade).

### T5. Risk Monitoring Webhooks - `Settings > Integrations`
- **Files**: `src/lib/lender/types.ts`, `src/lib/lender/lender-data.ts`, `src/components/lender/LenderSettingsPage.vue`
- Add a 6th webhook event domain **`Risk Monitoring`** with 3 events (bringing the catalog from 21 to 24 events):
  - `RISK_PULSE_SCORE_UPDATED`: Fired when a monthly Risk Pulse snapshot updates an active borrower's score.
  - `RISK_PULSE_BAND_DOWNGRADED`: Fired when an active borrower drops one or more Risk Pulse bands since disbursement.
  - `RISK_PULSE_COUNTERPARTY_SHARED`: Fired when a collateral counterparty approves consent to share their Risk Pulse score.

---

## 3. Data Layer Extensions (`src/lib/lender/`)

Extend `src/lib/lender/types.ts`, `src/lib/lender/lender-data.ts`, and `src/lib/lender/useLenderPortal.ts`:

- **`LenderRiskPulseSnapshot`**:
  - `monthLabel`: string (e.g., `Nov 2026`, `Oct 2026`, `Sep 2026`)
  - `score`: number (1.0–5.0)
  - `deltaVsPrev`: number
  - `verdict`: string
  - `strengths`: `{ area: string; label: string; score: number; signal: string }[]`
  - `watchOuts`: `{ area: string; label: string; score: number; signal: string }[]`
  - `report`: `RiskPulseReport` (or deterministic profile derived from `src/lib/risk-pulse/preview.json` scaled to each lead's score profile so every lead has coherent areas/categories/indicators)
  - `topCounterparties`: `{ rank: number; name: string; taxInvoices: number; dppSharePct: number; score: number }[]`
- **`CounterpartyRiskState`** on `LenderCollateralInvoice`:
  - `status`: `'shared' | 'unshared' | 'requested'`
  - `score?`: number (only rendered when `status === 'shared'`)
  - `paymentNote?`: string
  - `requestedAt?`: string
- **`LoanRiskTracking`** on `LenderLoan` (and active `LenderLead` details):
  - `scoreAtDisbursement`: number
  - `currentScore`: number
  - `deltaSinceDisbursement`: number
  - `watchlistFlag`: boolean
  - `watchlistReason?`: string
- **New Store Actions** in `useLenderPortal.ts`:
  - `requestCounterpartyScore(leadId: string)` (transitions counterparty risk status `unshared` -> `requested` with snackbar feedback)
  - `approveCounterpartyScoreDemo(leadId: string)` (optional prototype helper to preview the `shared` state immediately)
  - `loanPortfolioKpis` extended with `watchlistCount`

---

## 4. Multi-Agent Execution Breakdown & Model Tiers

Structured in 3 waves with clean file isolation so parallel agents do not collide:

```mermaid
flowchart LR
    W1["Wave 1: Risk Pulse Data & Store<br/>Agent 1 (pro)"]
    W2A["Wave 2: Leads & Drawer Triage<br/>Agent 2 (flash)"]
    W2B["Wave 2: Detail Header, Sidebar & Counterparty<br/>Agent 3 (pro)"]
    W2C["Wave 2: Executive RiskPulse Tab<br/>Agent 4 (pro)"]
    W2D["Wave 2: Active Loans Watchlist & Webhooks<br/>Agent 5 (flash)"]
    W3A["Wave 3: Static & Token Audit<br/>Agent 6 (flash)"]
    W3B["Wave 3: E2E Browser QA<br/>Agent 7 (browser / flash)"]

    W1 --> W2A
    W1 --> W2B
    W1 --> W2C
    W1 --> W2D
    W2A --> W3A
    W2B --> W3A
    W2C --> W3A
    W2D --> W3A
    W3A --> W3B
```

| Wave | Agent | Model | Owned Files | Scope |
| --- | --- | --- | --- | --- |
| **Wave 1** | **Agent 1 - Risk Data Architect** | `pro` | `src/lib/lender/types.ts`, `src/lib/lender/lender-data.ts`, `src/lib/lender/useLenderPortal.ts`, `src/lib/lender/risk-pulse-adapter.ts` | Risk Pulse types, coherent seeded borrower/counterparty/loan risk profiles + monthly snapshots, store actions (`requestCounterpartyScore`, watchlist KPIs). |
| **Wave 2** | **Agent 2 - Leads Triage UI** | `flash` | `src/components/lender/LenderLeadsPage.vue`, `src/components/lender/LenderLeadDrawer.vue` | Risk Pulse column (band-only when unclaimed, band + score + delta when claimed/rejected), Risk Band filter, drawer Risk Pulse preview card. |
| **Wave 2** | **Agent 3 - Underwriting Context & Counterparty** | `pro` | `src/components/lender/LenderLeadDetailPage.vue`, `src/components/lender/LenderOfferSidebar.vue` | Persistent top identity Risk Pulse pill, Offer Sidebar Risk Snapshot paired with Pefindo, Counterparty Risk Pulse row in `Loan Details` with blurred/request/shared states, mount `LenderRiskPulseTab`. |
| **Wave 2** | **Agent 4 - Executive RiskPulse Tab** | `pro` | `src/components/lender/LenderRiskPulseTab.vue` | Full executive-first RiskPulse tab reusing `RiskGauge`, `RiskScoreHead`, `RiskFactorRow`, `RiskIndicatorList` with month switcher, Highlights pair, expandable breakdown (fraud-check rule enforced), and top counterparties table. |
| **Wave 2** | **Agent 5 - Active Loans Watchlist & Webhooks** | `flash` | `src/components/lender/LenderLoansPage.vue`, `src/components/lender/LenderLoanDrawer.vue`, `src/components/lender/LenderSettingsPage.vue` | Risk Watchlist KPI + filter, Risk Pulse + delta column, At-Disbursement vs Current comparison in drawer, 3 new `Risk Monitoring` webhook events. |
| **Wave 3** | **Agent 6 - Static, Token & A11y Audit** | `flash` | Cross-check all modified files | Run `pnpm check && pnpm build`, verify zero raw colors, zero inline SVGs, tabular numerals, fraud-check redaction, and zero regressions. |
| **Wave 3** | **Agent 7 - E2E Browser QA** | `flash` (`browser`) | Localhost `http://localhost:5174/` | Verify end-to-end flows: Leads Risk Band filter + masked unclaimed preview -> Claim unlock -> Detail header pill + Offer sidebar snapshot + Counterparty request/shared flow -> RiskPulse tab month switch & accordion -> Active Loans Watchlist filter + drawer delta -> Settings 24 webhook events. |

---

## 5. Open Decisions to Confirm Before Starting Phase 2

1. **Unclaimed Lead Score Visibility**: On `Potential Leads` (where company name is still masked), show **band-only** (e.g., `Very Good` chip, exact score unlocked after claim) or show **band + 1-decimal score** immediately?
2. **Counterparty Consent Demo Helper**: When a counterparty's Risk Pulse is unshared (`RiskBlurredScore`) and the lender clicks `Request score`, should we also include a subtle prototype button (`Simulate approval`) so reviewers can see the unlocked score live in the demo?
3. **Active Loans Watchlist Threshold**: Flag a loan as Watchlist when `deltaSinceDisbursement <= -0.4` OR `currentScore < 2.6` (`Fair`/`Poor`), or also allow filtering by any Risk Band on `Active Loans`?

---

## 6. Acceptance Criteria

- [ ] `pnpm check` (`lint:tokens`, `oxlint src`, `vue-tsc -b`) and `pnpm build` pass with zero errors.
- [ ] `Leads` table displays Risk Pulse column and Risk Band filter; claiming a lead unlocks exact score, delta, highlights, and the `RiskPulse` tab.
- [ ] `Detail` page shows persistent Risk Pulse pill in the top identity card, Risk Snapshot next to `Pefindo checking` in the Offer Sidebar, and Counterparty Risk Pulse (shared or blurred + requestable) inside `Loan Details`.
- [ ] `RiskPulse` tab replaces the Phase 1 placeholder with an executive-first layout reusing existing `RiskGauge`, `RiskScoreHead`, `RiskFactorRow`, and `RiskIndicatorList`, supports switching monthly snapshots, and never exposes underlying fraud-check indicators.
- [ ] `Active Loans` shows the Watchlist KPI/filter, current Risk Pulse + delta since disbursement in the table, and At-Disbursement vs. Current comparison in the drawer and active loan sidebar.
- [ ] `Settings > Integrations` includes the `Risk Monitoring` webhook domain with 3 new events (24 total).
- [ ] Zero regressions on Phase 1 Lender Portal workflows and existing Achilles / Borrower / Consent / Sales screens.
