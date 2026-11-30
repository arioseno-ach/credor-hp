<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import RiskBandChip from '@/components/credor/risk-pulse/RiskBandChip.vue'
import { Button } from '@/components/ui/button'
import { Pagination } from '@/components/ui/pagination'
import { useAppView } from '@/composables/useAppView'
import { useSnackbar } from '@/composables/useSnackbar'
import { formatLenderDate, formatRupiah } from '@/lib/lender/lender-data'
import type { LenderLoan, LenderLoanStatus, LoanRiskTracking } from '@/lib/lender/types'
import { useLenderPortal } from '@/lib/lender/useLenderPortal'
import { formatDelta, formatScore } from '@/lib/risk-pulse'
import LenderLoanDrawer from './LenderLoanDrawer.vue'
import LenderPageHeader from './LenderPageHeader.vue'

type LoanFilterMode = 'all' | 'watchlist'

const { loans, loanPortfolioKpis, getLoanRisk } = useLenderPortal()
const { view, openLenderLoans } = useAppView()
const snackbar = useSnackbar()

const rowsPerPageOptions = [5, 10, 25, 50] as const
const rowsPerPage = ref<number>(10)
const currentPage = ref<number>(1)
const loanFilter = ref<LoanFilterMode>('all')

const selectedLoanId = ref<string | null>(null)
const drawerOpen = ref(false)

const selectedLoan = computed<LenderLoan | null>(() => {
  if (!selectedLoanId.value) return null
  return loans.value.find((item) => item.id === selectedLoanId.value) ?? null
})

const loanRisksById = computed<Record<string, LoanRiskTracking>>(() => {
  const map: Record<string, LoanRiskTracking> = {}
  for (const loan of loans.value) {
    map[loan.id] = getLoanRisk(loan.id)
  }
  return map
})

const filteredLoans = computed<LenderLoan[]>(() => {
  if (loanFilter.value === 'all') return loans.value
  return loans.value.filter((loan) => loanRisksById.value[loan.id]?.watchlist)
})

const totalPages = computed(() =>
  Math.max(1, Math.ceil(filteredLoans.value.length / rowsPerPage.value)),
)

const paginatedLoans = computed(() => {
  const start = (currentPage.value - 1) * rowsPerPage.value
  return filteredLoans.value.slice(start, start + rowsPerPage.value)
})

const statusMeta: Record<LenderLoanStatus, { label: string; tone: 'info' | 'error' | 'success' }> = {
  active: { label: 'Active', tone: 'info' },
  overdue: { label: 'Overdue', tone: 'error' },
  paid: { label: 'Paid', tone: 'success' },
}

const kpiCards = computed(() => [
  {
    id: 'total-active-loans',
    label: 'Total Active Loans',
    value: String(loanPortfolioKpis.value.totalActiveLoans),
    subtext: 'Manage all loans',
    tone: 'default' as const,
    interactive: false,
  },
  {
    id: 'total-active-value',
    label: 'Total Active Loan Value',
    value: formatRupiah(loanPortfolioKpis.value.totalActiveLoanValue),
    subtext: 'Across all borrowers',
    tone: 'default' as const,
    interactive: false,
  },
  {
    id: 'overdue-loans',
    label: 'Overdue Loans',
    value: String(loanPortfolioKpis.value.overdueLoansCount),
    subtext: 'Requires immediate action',
    tone: loanPortfolioKpis.value.overdueLoansCount > 0 ? ('error' as const) : ('default' as const),
    interactive: false,
  },
  {
    id: 'nearest-due-date',
    label: 'Nearest Due Date',
    value: loanPortfolioKpis.value.nearestDueDate
      ? formatLenderDate(loanPortfolioKpis.value.nearestDueDate)
      : '-',
    subtext: 'Upcoming maturity',
    tone: 'default' as const,
    interactive: false,
  },
  {
    id: 'risk-watchlist',
    label: 'Risk Watchlist',
    value: String(loanPortfolioKpis.value.watchlistCount),
    subtext: 'Loans needing attention',
    tone: loanPortfolioKpis.value.watchlistCount > 0 ? ('warning' as const) : ('default' as const),
    interactive: true,
  },
])

function formatRiskDelta(delta: number): string {
  return formatDelta(delta === 0 ? 0 : delta)
}

function riskTooltip(loanId: string): string | undefined {
  return loanRisksById.value[loanId]?.watchlistReason
}

function riskAriaLabel(loanId: string): string {
  const risk = loanRisksById.value[loanId]
  if (!risk) return 'Risk Pulse score unavailable'
  const base = `Risk Pulse ${formatScore(risk.currentScore)}, change since disbursement ${formatRiskDelta(risk.deltaSinceDisbursement)}`
  return risk.watchlistReason ? `${base}. ${risk.watchlistReason}` : base
}

function setLoanFilter(mode: LoanFilterMode) {
  loanFilter.value = mode
}

function handleKpiClick(cardId: string) {
  if (cardId !== 'risk-watchlist') return
  loanFilter.value = loanFilter.value === 'watchlist' ? 'all' : 'watchlist'
}

watch([rowsPerPage, loanFilter], () => {
  currentPage.value = 1
})

watch(totalPages, (nextTotalPages) => {
  if (currentPage.value > nextTotalPages) {
    currentPage.value = nextTotalPages
  }
})

watch(
  () => view.value,
  (currentView) => {
    if (currentView.name !== 'lender-loans' || !currentView.drawerId) return
    const matched = loans.value.find((item) => item.id === currentView.drawerId)
    if (matched) {
      selectedLoanId.value = matched.id
      drawerOpen.value = true
    }
  },
  { immediate: true },
)

function handleDrawerOpenChange(isOpen: boolean) {
  drawerOpen.value = isOpen
  if (!isOpen) {
    selectedLoanId.value = null
    if (view.value.name === 'lender-loans' && view.value.drawerId) {
      openLenderLoans()
    }
  }
}

function handleViewDetail() {
  drawerOpen.value = false
  selectedLoanId.value = null
}

function openLoanDrawer(loan: LenderLoan) {
  selectedLoanId.value = loan.id
  drawerOpen.value = true
}

async function copyApplicationNumber(applicationNumber: string) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(applicationNumber)
    }
  } catch {
    // Fallback gracefully in restricted browser contexts while still showing confirmation.
  }
  snackbar.show({
    variant: 'success',
    title: 'Application number copied',
    description: `${applicationNumber} copied to clipboard.`,
  })
}
</script>

<template>
  <section class="lender-loans" aria-label="Active Loans">
    <LenderPageHeader
      title="Active Loans"
      subtitle="Monitor active loans and track repayment progress across your portfolio."
    />

    <div class="lender-loans__kpis" role="region" aria-label="Loan portfolio summary">
      <template v-for="card in kpiCards" :key="card.id">
        <button
          v-if="card.interactive"
          type="button"
          class="lender-loans__kpi-card lender-loans__kpi-card--interactive"
          :data-tone="card.tone"
          :data-active="loanFilter === 'watchlist' ? 'true' : 'false'"
          :aria-pressed="loanFilter === 'watchlist'"
          @click="handleKpiClick(card.id)"
        >
          <span class="lender-loans__kpi-label">{{ card.label }}</span>
          <span class="lender-loans__kpi-value">{{ card.value }}</span>
          <span class="lender-loans__kpi-subtext">{{ card.subtext }}</span>
        </button>

        <article
          v-else
          class="lender-loans__kpi-card"
          :data-tone="card.tone"
        >
          <p class="lender-loans__kpi-label">{{ card.label }}</p>
          <p class="lender-loans__kpi-value">{{ card.value }}</p>
          <p class="lender-loans__kpi-subtext">{{ card.subtext }}</p>
        </article>
      </template>
    </div>

    <div class="lender-loans__surface">
      <div class="lender-loans__toolbar">
        <div class="lender-loans__toolbar-copy">
          <h2 class="lender-loans__section-title">Loan Portfolio</h2>
          <span class="lender-loans__count">
            {{ filteredLoans.length }} {{ filteredLoans.length === 1 ? 'loan' : 'loans' }}
          </span>
        </div>

        <div class="lender-loans__toolbar-actions">
          <div class="lender-loans__filter-group" role="group" aria-label="Filter loans">
            <button
              type="button"
              class="lender-loans__filter-btn"
              :class="{ 'lender-loans__filter-btn--active': loanFilter === 'all' }"
              :aria-pressed="loanFilter === 'all'"
              @click="setLoanFilter('all')"
            >
              All Loans
            </button>
            <button
              type="button"
              class="lender-loans__filter-btn"
              :class="{ 'lender-loans__filter-btn--active': loanFilter === 'watchlist' }"
              :aria-pressed="loanFilter === 'watchlist'"
              @click="setLoanFilter('watchlist')"
            >
              Risk Watchlist
            </button>
          </div>

          <label class="lender-loans__rows-control">
            <span class="lender-loans__rows-label">Rows per page</span>
            <span class="lender-loans__select-wrap">
              <select
                v-model.number="rowsPerPage"
                class="lender-loans__select"
                aria-label="Rows per page"
              >
                <option v-for="option in rowsPerPageOptions" :key="option" :value="option">
                  {{ option }}
                </option>
              </select>
              <img
                src="/icons/ui-actions/expand-more.svg"
                alt=""
                aria-hidden="true"
                class="lender-loans__select-chevron"
              />
            </span>
          </label>
        </div>
      </div>

      <div class="lender-loans__table-wrap">
        <table class="lender-loans__table">
          <thead>
            <tr>
              <th scope="col">Submission Date</th>
              <th scope="col">Application Number</th>
              <th scope="col">Company Name</th>
              <th scope="col">Due Date</th>
              <th scope="col" class="lender-loans__col-numeric">Approved Amount</th>
              <th scope="col" class="lender-loans__col-numeric">Disbursement Amount</th>
              <th scope="col">Loan Type</th>
              <th scope="col">Status</th>
              <th scope="col">Risk Pulse</th>
              <th scope="col" class="lender-loans__actions-head">Action</th>
            </tr>
          </thead>

          <tbody>
            <tr v-if="paginatedLoans.length === 0">
              <td colspan="10" class="lender-loans__empty">
                {{
                  loanFilter === 'watchlist'
                    ? 'No loans on the risk watchlist.'
                    : 'No active loans found.'
                }}
              </td>
            </tr>

            <tr v-for="loan in paginatedLoans" :key="loan.id">
              <td>
                <span class="lender-loans__cell-primary">
                  {{ formatLenderDate(loan.submittedAt) }}
                </span>
                <span class="lender-loans__cell-sub">{{ loan.relativeAge }}</span>
              </td>

              <td>
                <div class="lender-loans__app-cell">
                  <span class="lender-loans__app-number">{{ loan.applicationNumber }}</span>
                  <button
                    type="button"
                    class="lender-loans__copy-btn"
                    :aria-label="`Copy application number ${loan.applicationNumber}`"
                    title="Copy application number"
                    @click="copyApplicationNumber(loan.applicationNumber)"
                  >
                    <span class="lender-loans__copy-icon" aria-hidden="true"></span>
                  </button>
                </div>
              </td>

              <th scope="row">
                <span class="lender-loans__company">{{ loan.companyName }}</span>
              </th>

              <td class="lender-loans__cell-numeric">
                {{ formatLenderDate(loan.dueDate) }}
              </td>

              <td class="lender-loans__cell-numeric lender-loans__col-numeric">
                {{ formatRupiah(loan.approvedAmount) }}
              </td>

              <td class="lender-loans__cell-numeric lender-loans__col-numeric">
                {{ formatRupiah(loan.disbursementAmount) }}
              </td>

              <td>
                <span class="lender-loans__cell-primary lender-loans__cell-primary--wrap">
                  {{ loan.loanType }}
                </span>
                <span class="lender-loans__cell-sub">{{ loan.subType }}</span>
              </td>

              <td>
                <span
                  class="lender-loans__badge"
                  :data-tone="statusMeta[loan.status].tone"
                >
                  {{ statusMeta[loan.status].label }}
                </span>
              </td>

              <td>
                <div
                  v-if="loanRisksById[loan.id]"
                  class="lender-loans__risk-cell"
                  :title="riskTooltip(loan.id)"
                  :aria-label="riskAriaLabel(loan.id)"
                >
                  <div class="lender-loans__risk-main">
                    <RiskBandChip :score="loanRisksById[loan.id].currentScore" />
                    <span class="lender-loans__risk-score">
                      {{ formatScore(loanRisksById[loan.id].currentScore) }}
                    </span>
                  </div>
                  <span
                    class="lender-loans__risk-delta"
                    :data-watchlist="loanRisksById[loan.id].watchlist ? 'true' : 'false'"
                    :data-negative="loanRisksById[loan.id].deltaSinceDisbursement < 0 ? 'true' : 'false'"
                  >
                    {{ formatRiskDelta(loanRisksById[loan.id].deltaSinceDisbursement) }} vs disb.
                  </span>
                </div>
              </td>

              <td class="lender-loans__actions">
                <Button
                  type="button"
                  variant="outline"
                  color="neutral"
                  size="small"
                  @click="openLoanDrawer(loan)"
                >
                  <template #leadingIcon>
                    <img src="/icons/common-actions/visibility.svg" alt="" aria-hidden="true" />
                  </template>
                  View
                </Button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="filteredLoans.length > rowsPerPage" class="lender-loans__pagination">
        <Pagination
          v-model:page="currentPage"
          :total="filteredLoans.length"
          :items-per-page="rowsPerPage"
          label="Active loans pagination"
        />
      </div>
    </div>

    <LenderLoanDrawer
      :open="drawerOpen"
      :loan="selectedLoan"
      @update:open="handleDrawerOpenChange"
      @view-detail="handleViewDetail"
    />
  </section>
</template>

<style scoped>
.lender-loans {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-6);
  min-width: 0;
}

.lender-loans__kpis {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--primitives-padding-3);
}

.lender-loans__kpi-card {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
  min-width: 0;
  padding: var(--primitives-padding-4);
  border: var(--primitives-border-width-default) solid var(--component-stats-border);
  border-radius: var(--primitives-border-radius-md);
  background: var(--component-stats-item-background);
  font-family: inherit;
  text-align: left;
}

.lender-loans__kpi-card--interactive {
  cursor: pointer;
  transition:
    border-color var(--semantic-motion-duration-fast) ease,
    background-color var(--semantic-motion-duration-fast) ease;
}

.lender-loans__kpi-card--interactive:hover {
  border-color: var(--semantic-border-ach-color-border-strong);
  background: var(--component-stats-item-background-hover);
}

.lender-loans__kpi-card--interactive:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  outline-offset: var(--primitives-border-width-2);
}

.lender-loans__kpi-card--interactive[data-active='true'] {
  border-color: var(--semantic-border-warning-ach-color-border-warning-strong);
  background: var(--semantic-bg-warning-ach-color-bg-warning-surface);
}

.lender-loans__kpi-label {
  margin: 0;
  color: var(--component-stats-item-title);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  line-height: var(--primitives-line-heights-xs);
}

.lender-loans__kpi-value {
  margin: 0;
  color: var(--component-stats-item-number);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-lg);
  font-weight: 700;
  line-height: var(--primitives-line-heights-lg);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}

.lender-loans__kpi-card[data-tone='error'] .lender-loans__kpi-value {
  color: var(--semantic-text-error-ach-color-text-error);
}

.lender-loans__kpi-card[data-tone='warning'] .lender-loans__kpi-value {
  color: var(--semantic-text-warning-ach-color-text-warning);
}

.lender-loans__kpi-subtext {
  margin: 0;
  color: var(--component-stats-item-subtitle);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.lender-loans__surface {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-4);
  min-width: 0;
  padding: var(--primitives-padding-5);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-md);
  background: var(--component-card-background);
}

.lender-loans__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-3);
}

.lender-loans__toolbar-copy {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.lender-loans__model-chip {
  display: inline-flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  padding: 2px var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-canvas);
  color: var(--semantic-text-ach-color-text-secondary);
  font-family: inherit;
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
  cursor: pointer;
}

.lender-loans__model-chip:hover {
  border-color: var(--semantic-border-ach-color-border-strong);
}

.lender-loans__model-chip:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  outline-offset: 2px;
}

.lender-loans__model-action {
  color: var(--semantic-text-ach-color-text-link);
  font-weight: 600;
}

.lender-loans__toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--primitives-padding-3);
}

.lender-loans__filter-group {
  display: inline-flex;
  padding: 2px;
  border: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-default);
  border-radius: var(--primitives-border-radius-sm);
  background: var(--semantic-bg-ach-color-bg-canvas);
}

.lender-loans__filter-btn {
  padding: var(--primitives-padding-1) var(--primitives-padding-3);
  border: 0;
  border-radius: var(--primitives-border-radius-xs);
  background: transparent;
  color: var(--component-tabs-segmented-item-text-inactive);
  font-family: inherit;
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  line-height: var(--primitives-line-heights-2xs);
  white-space: nowrap;
  cursor: pointer;
}

.lender-loans__filter-btn:hover {
  color: var(--component-tabs-segmented-item-text);
}

.lender-loans__filter-btn:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  outline-offset: var(--primitives-border-width-2);
}

.lender-loans__filter-btn--active {
  background: var(--component-tabs-segmented-item-background-active);
  color: var(--component-tabs-segmented-item-text);
  box-shadow:
    calc(var(--primitives-shadows-xs-x) * 1px)
    calc(var(--primitives-shadows-xs-y) * 1px)
    calc(var(--primitives-shadows-xs-blur) * 1px)
    calc(var(--primitives-shadows-xs-spread) * 1px)
    var(--primitives-shadows-xs-color);
}

.lender-loans__section-title {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-md);
  font-weight: 600;
  line-height: var(--primitives-line-heights-md);
}

.lender-loans__count {
  padding: 2px var(--primitives-padding-2);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-tabs-counter-background);
  color: var(--component-tabs-counter-text);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  line-height: var(--primitives-line-heights-xs);
  font-variant-numeric: tabular-nums;
}

.lender-loans__rows-control {
  display: inline-flex;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.lender-loans__rows-label {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  line-height: var(--primitives-line-heights-xs);
}

.lender-loans__select-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.lender-loans__select {
  height: var(--primitives-padding-8);
  padding: 0 var(--primitives-padding-7) 0 var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--component-select-field-border);
  border-radius: var(--primitives-border-radius-sm);
  background: var(--component-select-field-background);
  color: var(--component-select-field-text);
  font-family: var(--primitives-font-families-body), sans-serif;
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  appearance: none;
  cursor: pointer;
}

.lender-loans__select:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--component-select-field-border-focus);
  outline-offset: var(--primitives-border-width-2);
}

.lender-loans__select-chevron {
  position: absolute;
  right: var(--primitives-padding-2);
  width: var(--primitives-padding-4);
  height: var(--primitives-padding-4);
  pointer-events: none;
}

.lender-loans__table-wrap {
  overflow-x: auto;
  min-width: 0;
}

.lender-loans__table {
  width: 100%;
  min-width: 860px;
  border-collapse: collapse;
  color: var(--component-table-row-text);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.lender-loans__table thead th {
  padding: var(--primitives-padding-2) var(--primitives-padding-2) var(--primitives-padding-3);
  border-bottom: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
  background: transparent;
  color: var(--component-table-header-text);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  line-height: var(--primitives-line-heights-xs);
  text-align: left;
}

.lender-loans__table thead th:first-child,
.lender-loans__table tbody td:first-child {
  padding-left: 0;
}

.lender-loans__table thead th:last-child,
.lender-loans__table tbody td:last-child {
  padding-right: 0;
}

.lender-loans__table td,
.lender-loans__table tbody th {
  padding: var(--primitives-padding-3) var(--primitives-padding-2);
  border-bottom: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
  font-weight: 400;
  text-align: left;
  vertical-align: middle;
}

.lender-loans__table tbody tr {
  transition: background-color var(--semantic-motion-duration-fast) ease;
}

.lender-loans__table tbody tr:hover {
  background: var(--semantic-bg-ach-color-bg-canvas);
}

.lender-loans__cell-primary {
  display: block;
  color: var(--semantic-text-ach-color-text-default);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.lender-loans__cell-primary--wrap {
  white-space: normal;
}

.lender-loans__cell-sub {
  display: block;
  margin-top: 2px;
  color: var(--semantic-text-ach-color-text-subtle);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.lender-loans__app-cell {
  display: inline-flex;
  align-items: center;
  gap: var(--primitives-padding-1);
}

.lender-loans__app-number {
  color: var(--semantic-text-ach-color-text-default);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.lender-loans__copy-btn {
  display: inline-grid;
  width: var(--primitives-padding-6);
  height: var(--primitives-padding-6);
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--primitives-border-radius-xs);
  background: transparent;
  color: var(--semantic-icon-ach-color-icon-subtle);
  cursor: pointer;
}

.lender-loans__copy-btn:hover {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
  color: var(--semantic-icon-ach-color-icon-default);
}

.lender-loans__copy-btn:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  outline-offset: var(--primitives-border-width-2);
}

.lender-loans__copy-icon {
  width: var(--primitives-font-sizes-sm);
  height: var(--primitives-font-sizes-sm);
  background: currentColor;
  mask: url('/icons/text-formatting/content-copy.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/text-formatting/content-copy.svg') center / contain no-repeat;
}

.lender-loans__company {
  display: block;
  min-width: 124px;
  color: var(--semantic-text-ach-color-text-default);
  font-weight: 600;
}

.lender-loans__cell-numeric {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.lender-loans__table thead th.lender-loans__col-numeric,
.lender-loans__table td.lender-loans__col-numeric {
  text-align: right;
}

.lender-loans__badge {
  display: inline-flex;
  align-items: center;
  padding: 2px var(--primitives-padding-2);
  border: var(--primitives-border-width-default) solid transparent;
  border-radius: var(--primitives-border-radius-infinite);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  line-height: var(--primitives-line-heights-xs);
  white-space: nowrap;
}

.lender-loans__badge[data-tone='info'] {
  background: var(--component-badge-info-background);
  border-color: var(--component-badge-info-border);
  color: var(--component-badge-info-text);
}

.lender-loans__badge[data-tone='error'] {
  background: var(--component-badge-error-background);
  border-color: var(--component-badge-error-border);
  color: var(--component-badge-error-text);
}

.lender-loans__badge[data-tone='success'] {
  background: var(--component-badge-success-background);
  border-color: var(--component-badge-success-border);
  color: var(--component-badge-success-text);
}

.lender-loans__risk-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.lender-loans__risk-main {
  display: inline-flex;
  align-items: center;
  gap: var(--primitives-padding-1);
}

.lender-loans__risk-score {
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  line-height: var(--primitives-line-heights-xs);
  font-variant-numeric: tabular-nums;
}

.lender-loans__risk-delta {
  color: var(--semantic-text-ach-color-text-subtle);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.lender-loans__risk-delta[data-negative='true'] {
  color: var(--semantic-text-error-ach-color-text-error);
}

.lender-loans__risk-delta[data-watchlist='true'] {
  color: var(--semantic-text-error-ach-color-text-error);
  font-weight: 700;
}

.lender-loans__table thead th.lender-loans__actions-head,
.lender-loans__table td.lender-loans__actions {
  text-align: right;
  white-space: nowrap;
}

.lender-loans__empty {
  padding: var(--primitives-padding-6) 0;
  color: var(--semantic-text-ach-color-text-secondary);
  text-align: center;
}

.lender-loans__pagination {
  padding-top: var(--primitives-padding-2);
}

@media (max-width: 1180px) {
  .lender-loans__kpis {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 860px) {
  .lender-loans__kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 600px) {
  .lender-loans__kpis {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  .lender-loans__kpi-card--interactive,
  .lender-loans__table tbody tr {
    transition: none;
  }
}
</style>
