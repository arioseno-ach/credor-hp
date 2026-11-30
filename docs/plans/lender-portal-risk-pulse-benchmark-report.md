# Benchmark & Strategy Report: Risk Pulse in a Lead-Forwarder Lender Portal

- **Context**: Credor operates as a **multi-lender B2B financing marketplace / lead forwarder**, not the balance-sheet underwriter. External lenders (banks, multifinance, P2P lenders) run their own Credit Committee, SLIK OJK / PEFINDO checks, and Loan Origination Systems (LOS).
- **North Star Goals**:
  1. **Increase lender acquisition & retention** (give lenders a reason to adopt Credor as a recurring origination channel).
  2. **Increase lead-claim conversion** (`Potential Leads` -> `Claimed Leads` -> funded deals).
- **Evaluation Target**: Current Phase 2 Risk Pulse implementation across `LenderLeadsPage`, `LenderLeadDrawer`, `LenderLeadDetailPage`, `LenderOfferSidebar`, `LenderRiskPulseTab`, `LenderLoansPage`, and `LenderSettingsPage`.

---

## 1. Executive Verdict: Are We on the Right Track?

**Short answer: Right track on *placement*, incomplete on *job-to-be-done*.**

Putting Risk Pulse directly into the Leads table, Review Drawer, Detail header, Offer Sidebar, and Active Loans watchlist solves the **visibility problem** from staging (where RiskPulse was buried in a 3rd tab).

However, for a **lead-forwarding business model**, external lenders **cannot and will not** approve a facility because Credor displays a `3.8 / 5` score:
- **Accountability cannot be outsourced**: Banks and licensed lenders must defend approvals to internal credit committees and OJK auditors via a documented **Credit Memo**. Nobody can write *"Achilles scored them 3.8"* as an underwriting rationale.
- **Regulatory framing (Indonesia POJK 29/2024 - PKA)**: Alternative credit scoring (*Pemeringkat Kredit Alternatif*) is formally regulated as a supplement to SLIK OJK and PEFINDO IdScore, requiring transparency, consent, and explainability.
- **Lender economics**: External lenders judge a lead marketplace by **Cost of Underwriting per Funded Deal**. If they have to claim blind leads, manually re-verify invoices, and re-key data into their own LOS, claim rates drop and lenders churn.

**The core strategic shift**:
- Stop positioning Risk Pulse primarily as a **"proprietary 1–5 credit rating"**.
- Position Risk Pulse as **"Pre-Verified e-Faktur Trade Intelligence & Credit-Memo Evidence"** that:
  1. Lets a lender decide in **15 seconds** whether a masked lead fits their credit box (driving **Claim Rate**).
  2. Cuts underwriter review time from hours to minutes with **verifiable DJP PJAP e-Faktur facts** they cannot get from SLIK/PEFINDO (driving **Lender Adoption**).

---

## 2. Industry Benchmarks: How Other Platforms Integrate Risk Scoring for External Lenders

| Category & Examples | Business Model | How They Present Risk to External Lenders | Key Mechanism That Drives Claim / Funding Rate |
| --- | --- | --- | --- |
| **B2B Lending Marketplaces**<br/>*Lendio, Funding Circle (Marketplace)* | Multi-lender lead forwarder / matchmaker | Do **not** rely on a standalone opaque score. Lenders configure a **Credit Box** (min revenue, time in business, industry exclusions, ticket size, risk tier). Leads arrive pre-matched with **explainable drivers** (cash flow, DSCR, NSF flags). | **Credit-box auto-matching**, exclusive claim windows (e.g., 2–24h SLA), and **structured rejection feedback loops** that tune future lead quality. |
| **Invoice & Supply Chain Finance Exchanges**<br/>*Taulia (SAP), C2FO Network Finance, Kriya* | Marketplace connecting SME suppliers, corporate buyers, and bank/institutional funders | **Pivots risk from Seller to Buyer (Debtor)**. Highlights corporate buyer creditworthiness, verified ERP/invoice approval status, buyer concentration, and historical buyer-supplier trade corridor. | **Buyer-first underwriting** + cryptographic/ERP verification that the invoice is genuine and acknowledged by the buyer (eliminates ghost-invoice fraud). |
| **Underwriting Data Infrastructure**<br/>*Codat (Assess), Ocrolus, Heron Data, Crediflow* | B2B data/risk layer feeding external lenders' LOS | "Single pane of glass": pairs raw documents/data with **synthesized financial ratios**, **exception-based red flags** (tampering, mismatches, anomalies), and **one-click LOS export / Credit Memo draft**. | **Zero re-keying & auditability**: underwriters trust *verifiable source metrics* (with source attribution) far more than an abstract score. |
| **Indonesia B2B Invoice Financing Ecosystem**<br/>*SLIK OJK, PEFINDO IdScore, POJK 29/2024 (PKA) + e-Faktur* | Mandatory bureau checks + alternative tax/trade data | **SLIK OJK + PEFINDO** cover formal debt history & collectibility (*Lancar–Macet*), while **DJP e-Faktur** proves real-time B2B trade velocity, VAT compliance, and buyer-supplier authenticity. | Combining bureau baseline with **PJAP-verified e-Faktur proof** closes the #1 Indonesian factoring risk: fake invoices and double financing. |

---

## 3. Honest Evaluation of Our Current Phase 2 Implementation

### What Works Well (Keep & Build On)
1. **Right Workflow Placement**: Surfacing Risk Pulse in `Leads` -> `Drawer` -> `Detail Header` -> `Offer Sidebar` -> `Active Loans` matches the "single pane of glass" benchmark and removes staging's tab-switching fatigue.
2. **Counterparty Risk Pulse in `Loan Details`**: Directly aligns with Taulia/C2FO/Kriya and Indonesian AR factoring reality (buyer risk is primary). Respecting consent via `RiskBlurredScore` + `Request score` is legally sound under UU PDP & OJK rules.
3. **Executive-First `RiskPulse` Tab**: Verdict + Highlights (`What's working` / `Needs attention`) + expandable area breakdown is dramatically more scannable than staging's 10+ raw metric tables.
4. **Post-Disbursement Watchlist & Risk Webhooks**: `Risk Watchlist` on `Active Loans` and `RISK_PULSE_*` webhooks give enterprise lenders an ongoing portfolio-monitoring reason to stay integrated.

### 6 Structural Gaps Holding Back Claim Rates & Lender Adoption

| # | Gap in Current Phase 2 Design | Why It Hurts a Lead-Forwarder Marketplace |
| --- | --- | --- |
| **1** | **Too much is hidden before Claim (`Potential Leads`)** | Unclaimed leads mask the company name, hide the numeric Risk Pulse score, AND lock Counterparty Risk Pulse (`Available after claiming`). An AR lender cannot tell if the corporate buyer is Tier-1 or if the invoice is e-Faktur verified before spending underwriting effort. |
| **2** | **Score looks like a black-box rating instead of Credit-Memo evidence** | Showing `Good · 2.8` and category bars is helpful for quick triage, but lacks the **hard verifiable facts** underwriters copy into a credit memo (e.g., *12-mo verified e-Faktur turnover, VAT on-time filing rate, repeat invoices with this buyer, zero duplicate financing*). |
| **3** | **No "Export Credit Pack / Send to LOS" workflow** | Because the lender approves the deal in their *own* system, viewing Risk Pulse only inside Credor's browser forces manual screenshots or re-typing. |
| **4** | **No Lender Credit Box / Appetite Matching** | Lenders must manually filter `Loan Type` + `Risk Band` every session. Without saved appetite rules (`Match %` or `Fits your Credit Box`), irrelevant leads create noise and lower perceived lead quality. |
| **5** | **Achilles' PJAP / e-Faktur moat is invisible** | Credor's biggest unfair advantage over every generic lead broker is **official DJP PJAP e-Faktur verification**. Right now the UI does not prominently badge *"e-Faktur Verified via DJP PJAP"* or *"No duplicate invoice detected"* at the point of claiming. |
| **6** | **Free-text rejection with no learning loop** | Rejecting a lead captures unstructured text instead of structured reason codes (`Buyer risk`, `Out of industry`, `Ticket size`, `SLIK/Pefindo fail`), missing the data needed to improve lead matching. |

---

## 4. Actionable Playbook: How to Increase Lead Claiming & Make Risk Pulse Indispensable

### A. Drive Higher Claim Rates on `Potential Leads` (Pre-Claim Conversion)
Keep borrower PII masked to protect marketplace economics, **but unmask non-PII deal-qualifying proof before claim**:
1. **Surface "Verified Deal Signals" pills on every Potential Lead row & Drawer**:
   - `e-Faktur Verified` (DJP PJAP authenticity check)
   - `Docs Ready (5/5)` (eliminates chasing missing KYC files)
   - `Repeat Buyer Corridor` (e.g., `14 past invoices · 18 mo` between this supplier and buyer — huge fraud-reduction signal)
2. **Show Counterparty Risk Tier Pre-Claim (for AR Invoice Financing)**:
   - Even before claiming the borrower, display the **Debtor/Buyer tier** (e.g., `Buyer Risk: Very Good` or `Enterprise Buyer · 12-mo on-time`) so AR lenders immediately recognize bankable receivables.
3. **Add `Credit Box Match` Badge + Saved Appetite in `Settings`**:
   - Add a `Credit Appetite / Credit Box` tab under `Settings` (next to `Integrations`) where lenders set: allowed loan types, min Risk Pulse band, ticket size range, max tenor, and excluded industries.
   - Show a `Matches Credit Box` filter & pill on `Potential Leads` so lenders claim high-fit leads first.
4. **Add Urgency / Freshness Indicators**:
   - Show `Verified today` / `Synced 2h ago` and claim SLA/exclusivity window (e.g., `24h review window`) so leads feel live, not stale.

### B. Make Risk Pulse Genuinely Useful for External Credit Committees (Lender Retention)
5. **Pair the 1–5 Score with Hard Verifiable e-Faktur Facts ("Underwriting Evidence Strip")**:
   - At the top of `LenderRiskPulseTab` and inside `LenderOfferSidebar`, display 4 concrete, audit-ready metrics above the score breakdown:
     - **12-Mo e-Faktur Turnover** (e.g., `Rp 18.4B`, `+14% YoY`)
     - **Tax Compliance Rate** (e.g., `12/12 months filed on time`)
     - **Buyer-Supplier Track Record** (e.g., `14 verified invoices · 0 cancellations`)
     - **Duplicate Financing Check** (e.g., `Clear across Achilles network`)
6. **Add One-Click "Download Risk Pulse Credit Pack (PDF / JSON)"**:
   - Place an `Export Credit Pack` action in `LenderRiskPulseTab` and `LenderLeadDetailPage` header so analysts can attach a clean, timestamped, PJAP-backed evidence summary straight into their internal Credit Memo or push it to their LOS via webhook/API.
7. **Frame Risk Pulse Explicitly as "Complement to SLIK OJK & PEFINDO"**:
   - In the Offer Sidebar, group **External Bureau (`Pefindo / SLIK Check`)** + **Achilles Trade Intelligence (`Risk Pulse + e-Faktur Proof`)** side-by-side so underwriters see *what each source covers* (historical debt vs. real-time trade & invoice authenticity) without feeling forced to trust a competing black-box score.
8. **Structured Rejection Reasons (Closed-Loop Matching)**:
   - In the `Reject Lead` dialog, add selectable reason chips (`Outside industry appetite`, `Ticket size out of range`, `Buyer risk too high`, `Borrower Risk Pulse too low`, `SLIK/PEFINDO failed`, `Missing documents`) + optional note, with microcopy: *"Used to refine future lead matches."*

---

## 5. Recommended Prioritization Roadmap

| Priority | Initiative | Primary KPI Impact | Effort |
| --- | --- | --- | --- |
| **P0 (Quick Win)** | **Pre-Claim Verified Signals** (`e-Faktur Verified`, `Docs Ready`, Buyer Risk Tier, Buyer-Supplier tenure) on `Potential Leads` & `Review Drawer` | **+Claim Rate** (removes "mystery box" friction) | Small |
| **P0 (Quick Win)** | **Underwriting Evidence Strip** (4 hard e-Faktur/tax metrics) + **Export Credit Pack (PDF/JSON)** button on `LenderRiskPulseTab` | **+Lender Trust & Underwriting Speed** | Small |
| **P1 (High Impact)** | **Lender Credit Box Settings** (`Settings > Credit Appetite`) + `Matches Credit Box` badge/filter on `Leads` | **+Claim Rate & Lender Retention** (zero noise) | Medium |
| **P1 (High Impact)** | **Structured Rejection Reasons** in `Reject Lead` modal feeding match preferences | **+Lead Quality Over Time** | Small |
| **P2 (Moat)** | **Direct LOS / API Sync** (push claimed lead + Risk Pulse JSON payload via Webhook/API) + **Duplicate Financing Alert** across Achilles PJAP network | **+Enterprise Bank / Multifinance Adoption** | Medium–Large |

---

## 6. Minor Polish Items Caught in Phase 2 Browser QA
Before or alongside P0 above, two small polish items from Phase 2 QA should be cleaned up:
1. **`Active Loans` Watchlist count alignment**: `loanPortfolioKpis.watchlistCount` counts `9` non-paid watchlist loans while the `Risk Watchlist` table toggle currently includes `2` `Paid` loans (`11` rows). Exclude `paid` loans from the Watchlist filter so KPI count and table count match (`9` = `9`).
2. **`Settings > Integrations` table width**: The webhook event catalog table (`min-width: 720px`) slightly overflows its `693px` container at `1280px` viewport, clipping the right edge of `Purpose`. Remove the fixed `min-width` or allow text wrapping cleanly within the card container.
