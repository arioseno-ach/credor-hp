<script setup lang="ts">
import { computed, ref } from 'vue'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import RiskAreaTable from '@/components/credor/risk-pulse/RiskAreaTable.vue'
import RiskBandChip from '@/components/credor/risk-pulse/RiskBandChip.vue'
import RiskGauge from '@/components/credor/risk-pulse/RiskGauge.vue'
import RiskScoreHead from '@/components/credor/risk-pulse/RiskScoreHead.vue'
import { useLenderPortal } from '@/lib/lender/useLenderPortal'
import { formatDelta, formatScore, getAreas } from '@/lib/risk-pulse'

const props = defineProps<{ leadId: string }>()

const { getRiskProfile } = useLenderPortal()
const profile = computed(() => getRiskProfile(props.leadId))
const monthIndex = ref(0)
const snapshot = computed(() => profile.value.history[monthIndex.value] ?? profile.value.current)
const previous = computed(() => profile.value.history[monthIndex.value + 1] ?? null)
const previousShort = computed(() => previous.value?.monthLabel.split(' ')[0])

const areaRows = computed(() => {
  const reportAreas = getAreas(snapshot.value.report)
  return snapshot.value.areas.map((area) => ({
    ...area,
    reportArea: reportAreas.find((r) => r.id === area.id) ?? null,
  }))
})
</script>

<template>
  <section class="rpt" aria-label="RiskPulse">
    <header class="rpt__verdict">
      <div class="rpt__gauge"><RiskGauge :score="snapshot.score" /></div>
      <div class="rpt__verdict-text">
        <div class="rpt__chips">
          <RiskBandChip :score="snapshot.score" />
          <span v-if="previous" class="rpt__delta" :class="{ 'rpt__delta--down': snapshot.deltaVsPrev < 0 }">
            {{ formatDelta(snapshot.deltaVsPrev) }} vs {{ previousShort }}
          </span>
        </div>
        <p class="rpt__verdict-line">{{ snapshot.verdict }}</p>
        <label class="rpt__month">
          <span class="rpt__month-label">Month</span>
          <select v-model.number="monthIndex" class="rpt__select">
            <option v-for="(item, index) in profile.history" :key="item.monthLabel" :value="index">
              {{ item.monthLabel }}
            </option>
          </select>
        </label>
      </div>
    </header>

    <div class="rpt__highlights">
      <section aria-labelledby="rpt-strengths">
        <h3 id="rpt-strengths" class="rpt__h">What's working</h3>
        <ul class="rpt__list">
          <li v-for="item in snapshot.strengths" :key="item.area" class="rpt__signal">
            <span class="rpt__signal-text">
              <span class="rpt__signal-label">{{ item.label }}</span>
              <span class="rpt__signal-area">{{ item.area }}</span>
            </span>
            <span class="rpt__num">{{ formatScore(item.score) }}</span>
          </li>
        </ul>
      </section>
      <section aria-labelledby="rpt-watch">
        <h3 id="rpt-watch" class="rpt__h">Needs attention</h3>
        <ul v-if="snapshot.watchOuts.length" class="rpt__list">
          <li v-for="item in snapshot.watchOuts" :key="item.area" class="rpt__signal">
            <span class="rpt__signal-text">
              <span class="rpt__signal-label">{{ item.label }}</span>
              <span class="rpt__signal-area">{{ item.area }}</span>
            </span>
            <span class="rpt__num">{{ formatScore(item.score) }}</span>
          </li>
        </ul>
        <p v-else class="rpt__empty">Nothing needs attention this month. Every area is in a healthy range.</p>
      </section>
    </div>

    <section aria-labelledby="rpt-areas">
      <h3 id="rpt-areas" class="rpt__h">Area breakdown</h3>
      <Accordion type="single" collapsible>
        <AccordionItem v-for="area in areaRows" :key="area.id" :value="area.id">
          <AccordionTrigger>
            <RiskScoreHead
              :title="area.name"
              :score="area.score"
              :delta="previous ? area.delta : null"
              :delta-label="previousShort"
            />
          </AccordionTrigger>
          <AccordionContent>
            <p v-if="!area.reportArea || !area.reportArea.categories.length" class="rpt__empty">
              No category detail available for this area.
            </p>
            <RiskAreaTable v-else :area="area.reportArea" :report="snapshot.report" />
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </section>

    <section aria-labelledby="rpt-cp">
      <h3 id="rpt-cp" class="rpt__h">Top counterparties</h3>
      <table class="rpt__table">
        <thead>
          <tr>
            <th scope="col" class="rpt__rank">#</th>
            <th scope="col">Counterparty</th>
            <th scope="col" class="rpt__right">Invoices</th>
            <th scope="col" class="rpt__right">DPP</th>
            <th scope="col">Band</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="cp in profile.topCounterparties" :key="cp.rank">
            <td class="rpt__rank rpt__num">{{ cp.rank }}</td>
            <td class="rpt__name">{{ cp.name }}</td>
            <td class="rpt__right rpt__num">{{ cp.taxInvoices }}</td>
            <td class="rpt__right rpt__num">{{ cp.dppSharePct }}%</td>
            <td><RiskBandChip :score="cp.score" /></td>
          </tr>
        </tbody>
      </table>
    </section>
  </section>
</template>

<style scoped>
.rpt {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: var(--primitives-padding-8);
  color: var(--semantic-text-ach-color-text-default);
}

.rpt__verdict {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--primitives-padding-6);
}

.rpt__gauge {
  width: 200px;
  max-width: 100%;
  flex: none;
}

.rpt__verdict-text {
  display: flex;
  min-width: 0;
  flex: 1 1 200px;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--primitives-padding-3);
}

.rpt__chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--primitives-padding-3);
}

.rpt__delta {
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.rpt__delta--down {
  color: var(--semantic-text-error-ach-color-text-error);
}

.rpt__verdict-line {
  margin: 0;
  font-size: var(--primitives-font-sizes-md);
  line-height: var(--primitives-line-heights-md);
  font-weight: 500;
}

.rpt__month {
  display: inline-flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  font-size: var(--primitives-font-sizes-sm);
}

.rpt__controls-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--primitives-padding-4);
}

.rpt__model-bar {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-1) var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-canvas);
  font-size: var(--primitives-font-sizes-xs);
}

.rpt__model-label {
  color: var(--semantic-text-ach-color-text-secondary);
}

.rpt__model-link {
  padding: 0;
  border: 0;
  background: none;
  color: var(--semantic-text-ach-color-text-link);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.rpt__model-link:hover {
  color: var(--semantic-text-ach-color-text-hover);
  text-decoration: underline;
}

.rpt__model-link:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  outline-offset: 2px;
  border-radius: var(--primitives-border-radius-xs);
}

.rpt__month-label {
  color: var(--semantic-text-ach-color-text-secondary);
}

.rpt__select {
  padding: var(--primitives-padding-1) var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-default);
  border-radius: var(--primitives-border-radius-md);
  background: var(--semantic-bg-ach-color-bg-surface);
  color: var(--semantic-text-ach-color-text-default);
  font: inherit;
}

.rpt__select:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--component-input-border-focus);
  outline-offset: 1px;
}

.rpt__highlights {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--primitives-padding-6);
}

.rpt__h {
  margin: 0 0 var(--primitives-padding-3);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
  font-weight: 600;
}

.rpt__list {
  display: flex;
  margin: 0;
  padding: 0;
  flex-direction: column;
  list-style: none;
}

.rpt__signal {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-3) 0;
  border-bottom: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
}

.rpt__signal-text {
  display: flex;
  min-width: 0;
  flex-direction: column;
}

.rpt__signal-label {
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 500;
  overflow-wrap: anywhere;
}

.rpt__signal-area,
.rpt__empty {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.rpt__num {
  font-variant-numeric: tabular-nums;
}

.rpt__table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--primitives-font-sizes-xs);
}

.rpt__table th {
  padding: var(--primitives-padding-2) var(--primitives-padding-2) var(--primitives-padding-2) 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-weight: 500;
  text-align: left;
}

.rpt__table td {
  padding: var(--primitives-padding-3) var(--primitives-padding-2) var(--primitives-padding-3) 0;
  border-top: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
  vertical-align: middle;
}

.rpt__table th:last-child,
.rpt__table td:last-child {
  padding-right: 0;
}

.rpt__table .rpt__right {
  text-align: right;
}

.rpt__rank {
  width: 1%;
}

.rpt__name {
  min-width: 0;
  overflow-wrap: anywhere;
}
</style>
