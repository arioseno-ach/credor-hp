<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { verifiedCompany } from '@/components/credor/personalisation'
import { useAppView } from '@/composables/useAppView'
import { useDjpConnection } from '@/composables/useDjpConnection'
import { useSnackbar } from '@/composables/useSnackbar'
import { usePrototypeState } from '@/lib/prototype/usePrototypeState'
import {
  bottomCategories,
  coverage,
  evidenceFor,
  formatDelta,
  getAreas,
  describeDataPoints,
  indicatorsFor,
  originalAreaLabel,
  sortMacroToMicro,
  riskPulseMonths,
  riskPulseUpdatedAt,
  scoreBand,
  scoreDelta,
  topCategories,
  verdict,
  summaryTier,
  verdictFallback,
} from '@/lib/risk-pulse'
import { getLayerVisual } from '@/lib/risk-pulse/layer-visuals'
import RiskAreaTable from './RiskAreaTable.vue'
import RiskBandChip from './RiskBandChip.vue'
import RiskFactorRow from './RiskFactorRow.vue'
import RiskGauge from './RiskGauge.vue'
import RiskIndicatorList from './RiskIndicatorList.vue'
import RiskPartnerEmptyBanner from './RiskPartnerEmptyBanner.vue'
import RiskPartnerOnboardingDialog from './RiskPartnerOnboardingDialog.vue'
import RiskStatusPill from './RiskStatusPill.vue'
import { Avatar } from '@/components/ui/avatar'
import { formatNpwp, PARTNER_REPORT_URL } from './partner-access'
import { usePartnerAccess } from '@/composables/usePartnerAccess'
import RiskScoreHead from './RiskScoreHead.vue'

/** Set when reading a partner's report they shared; the page then hides everything about the signed-in company. */
const props = defineProps<{ partnerId?: string }>()

const { goHome, openApply, openPartnerReport, openPartners } = useAppView()
const { openDrawer: openDjpDrawer } = useDjpConnection()
const { show } = useSnackbar()
const { state: prototype, setRiskPulse } = usePrototypeState()

// Partner scores: locked until the partner accepts a request (simulated email and consent).
const { partners } = usePartnerAccess()
const PARTNER_PREVIEW = 5
const partner = computed(() => (props.partnerId ? partners.value.find((item) => item.id === props.partnerId) : undefined))
const sharedPartnersCount = computed(() => partners.value.filter((item) => item.status === 'unlocked').length)
const previewPartners = computed(() => partners.value.slice(0, PARTNER_PREVIEW))
const partnerOnboardingOpen = ref(false)

const view = computed(() => {
  if (props.partnerId) return partner.value?.status === 'unlocked' ? 'ready' : 'revoked'
  return prototype.modules.riskPulse ?? 'ready'
})
const isReady = computed(() => view.value === 'ready')
const showPartnerSidebar = computed(() => !props.partnerId && isReady.value)
const summary = computed(() => (prototype.modules.summaryDown ? verdictFallback(report.value, summaryTier(overall.value)) : verdict))

/** Why there is no report. Each state says what is happening and what to do next. */
const statusCopy = {
  syncing: {
    headline: 'We are syncing your tax data.',
    body: 'Your Company Health appears here once the sync finishes. You can still apply for financing while you wait.',
  },
  empty: {
    headline: 'Your Company Health is not ready yet.',
    body: 'Connect your tax data and we will calculate your first score.',
  },
  error: {
    headline: 'We could not load your Company Health.',
    body: 'Something went wrong on our side. Your data is safe. Try again in a moment.',
  },
  revoked: {
    headline: 'Your access to this report has ended.',
    body: 'The company no longer shares its Company Health with you. You can request it again from Partners.',
  },
} as const
const verdictCopy = computed(() => {
  if (view.value !== 'ready') return statusCopy[view.value]
  // The demo verdict speaks to the signed-in company, so a partner's report gets a neutral one.
  if (partner.value) {
    return {
      // The name and the access period are already in the header and the shared strip.
      headline: `In the ${band.value} band.`,
      body: 'The areas below explain how this company scores.',
    }
  }
  return summary.value
})

/** The support channel is outside this prototype, so the action only says where it leads. */
function contactUs() {
  show({
    variant: 'neutral',
    title: 'Opens Talk to us',
    description: 'Contacting the Credor team is not part of this prototype.',
  })
}

/** Prototype report, rewritten on the same 1 to 5 baseline as this page. */
const reportUrl = PARTNER_REPORT_URL

// Newest month first; the latest is the real preview, earlier months are prototype history.
const monthKey = ref(riskPulseMonths[0].key)
const monthIndex = computed(() =>
  Math.max(0, riskPulseMonths.findIndex((month) => month.key === monthKey.value)),
)
const month = computed(() => riskPulseMonths[monthIndex.value])
const previousMonth = computed(() => riskPulseMonths[monthIndex.value + 1])
const report = computed(() => month.value.report)

// Prototype control: a fixed score per tier (Watch, Moderate, Strong) to preview gauge, score, label and copy.
const simulatedScores = { low: 2.2, mid: 3, high: 4.5 } as const
const simulated = computed(() => {
  const tier = prototype.modules.scoreTier
  return tier && tier !== 'auto' ? simulatedScores[tier] : null
})
// shortcut: a partner's report shows its own score over the demo areas; a real report brings its own data.
const overall = computed(() => partner.value?.score ?? simulated.value ?? report.value.overall)
const counts = computed(() => coverage(report.value))
const areas = computed(() => sortMacroToMicro(getAreas(report.value)))

// Band index, not label: the loan simulator still names its bands in Bahasa.
const band = computed(() => scoreBand(overall.value))

/** Change against the month before; null for the oldest month. */
const overallDelta = computed(() =>
  previousMonth.value && simulated.value === null && !partner.value ? scoreDelta(overall.value, previousMonth.value.report.overall) : null,
)

function areaDelta(areaId: string) {
  // Month-on-month changes are the signed-in company's history, so a partner's report shows none.
  if (partner.value) return null
  const current = report.value.layers.find((layer) => layer.id === areaId)
  const previous = previousMonth.value?.report.layers.find((layer) => layer.id === areaId)
  return current && previous ? scoreDelta(current.score, previous.score) : null
}

function deltaTone(delta: number) {
  return delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat'
}

const allChapters = [
  { id: 'rp-verdict', label: 'Verdict' },
  // What's working and Needs attention sit side by side, so they share one nav stop.
  { id: 'rp-highlights', label: 'Highlights' },
  { id: 'rp-breakdown', label: 'Breakdown' },
  { id: 'rp-improve', label: 'How to improve' },
]
// A partner's report stops after Breakdown: improving and partners are about the signed-in company. The page is keyed per partner, so this never changes after setup.
const chapters = props.partnerId ? allChapters.slice(0, 3) : allChapters

const stories = computed(
  () =>
    [
      {
        id: 'rp-working',
        title: "What's working",
        tone: 'strength',
        categories: topCategories(3, report.value),
      },
      {
        id: 'rp-attention',
        title: 'Needs attention',
        tone: 'weakness',
        categories: bottomCategories(3, report.value),
      },
    ] as const,
)

/** Data points shown under a highlighted category: up to three that match its sentence. */
function evidence(categoryName: string, tone: 'strength' | 'weakness') {
  return evidenceFor(categoryName, tone, 3, report.value)
}

/** How many of the category's data points are listed, out of all it has. */
function dataPointCount(categoryName: string, tone: 'strength' | 'weakness') {
  const total = indicatorsFor(categoryName, report.value).length
  return `${evidence(categoryName, tone).length} of ${total} data point${total === 1 ? '' : 's'}`
}

/** Heading track + one track per category, shared by both cells so matching rows stay level. */
const pairRows = computed(() => 1 + Math.max(...stories.value.map((story) => story.categories.length)))

// Sticky chapter nav
const activeId = ref(chapters[0].id)
const navList = ref<HTMLElement | null>(null)
const titleHeading = ref<HTMLElement | null>(null)
const indicator = ref({ x: 0, width: 0, ready: false })

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

const endMarker = ref<HTMLElement | null>(null)

let observer: IntersectionObserver | undefined
let edgeObserver: IntersectionObserver | undefined
let atStart = true
// Set once the observers exist; re-reads the band after a jump lock ends.
let refreshActive = () => {}
let atEnd = false
let lockTimer: number | undefined
let locked = false

function jumpTo(id: string) {
  const section = document.getElementById(id)
  if (!section) return
  activeId.value = id
  // Hold the highlight on the chosen chapter while a smooth scroll passes the ones in between.
  locked = true
  window.clearTimeout(lockTimer)
  lockTimer = window.setTimeout(() => {
    locked = false
    refreshActive()
  }, 900)
  section.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  section.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
}

onMounted(() => {
  titleHeading.value?.focus({ preventScroll: true })

  const intersecting = new Set<string>()

  function updateActive() {
    if (locked) return
    // With the page title in view no chapter has reached the band yet (tall phone header): that is the verdict.
    if (atStart) {
      activeId.value = chapters[0].id
      return
    }
    // On tall screens the last chapter never reaches the band; reaching the end of the page selects it.
    if (atEnd) {
      activeId.value = chapters[chapters.length - 1].id
      return
    }
    const current = chapters.find((chapter) => intersecting.has(chapter.id))
    if (current) activeId.value = current.id
  }
  refreshActive = updateActive

  // A thin band a quarter of the way down the viewport: the chapter crossing it is the one being read.
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) intersecting.add(entry.target.id)
        else intersecting.delete(entry.target.id)
      }
      updateActive()
    },
    { rootMargin: '-25% 0px -70% 0px' },
  )
  for (const chapter of chapters) {
    const section = document.getElementById(chapter.id)
    if (section) observer.observe(section)
  }

  // Place the tab underline once layout and fonts settle, then let it slide on later changes.
  moveIndicator()
  document.fonts?.ready.then(moveIndicator)
  window.addEventListener('resize', moveIndicator)
  requestAnimationFrame(() => (indicator.value.ready = true))

  edgeObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.target === titleHeading.value) atStart = entry.isIntersecting
      else atEnd = entry.isIntersecting
    }
    updateActive()
  })
  for (const marker of [titleHeading.value, endMarker.value]) {
    if (marker) edgeObserver.observe(marker)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', moveIndicator)
  observer?.disconnect()
  edgeObserver?.disconnect()
  window.clearTimeout(lockTimer)
})

// On narrow screens the nav scrolls sideways; keep the active chapter in view.
/** One underline under the active tab; the tab's offset inside the list is also where it scrolls with. */
function moveIndicator() {
  const link = navList.value?.querySelector<HTMLElement>('[aria-current="location"]')
  if (link) indicator.value = { ...indicator.value, x: link.offsetLeft, width: link.offsetWidth }
}

watch(activeId, async () => {
  await nextTick()
  moveIndicator()
  const list = navList.value
  const link = list?.querySelector<HTMLElement>('[aria-current="location"]')
  if (!list || !link || list.scrollWidth <= list.clientWidth) return
  // Scroll only the tab strip, to the nearest edge (centring cut "Verdict" down to its last letter),
  // so a page scroll from jumpTo is never interrupted.
  const min = link.offsetLeft + link.offsetWidth - list.clientWidth
  const max = link.offsetLeft
  list.scrollTo({
    left: Math.min(Math.max(list.scrollLeft, min), max),
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  })
})
</script>

<template>
  <div class="rp" :class="{ 'rp--with-sidebar': showPartnerSidebar }">
    <button v-if="partnerId" type="button" class="rp__back" @click="openPartners()">
      <span class="rp__back-icon" aria-hidden="true"></span>
      Back to Partners
    </button>
    <div v-else class="rp__topbar">
      <button
        type="button"
        class="rp__back rp__back--icon"
        aria-label="Back to Home"
        @click="goHome('risk-card-view-details')"
      >
        <span class="rp__back-icon" aria-hidden="true"></span>
      </button>
      <img class="rp__logo" src="/logo/logo-riskpulse.svg" alt="Credor RiskPulse" />
    </div>

    <div :class="{ rp__layout: showPartnerSidebar }">
      <div class="rp__main">
        <header class="rp__header">
          <div class="rp__title-row">
            <!-- A partner's report leads with who it belongs to, so it never reads as your own. -->
            <div v-if="partner" class="rp__title-block rp__title-block--partner">
              <Avatar :initials="partner.initials" />
              <div>
                <p class="rp__eyebrow">Shared report · Company Health</p>
                <h1 id="risk-pulse-title" ref="titleHeading" class="rp__title" tabindex="-1">{{ partner.name }}</h1>
                <p class="rp__subtitle">
                  NPWP {{ formatNpwp(partner.npwp) }}<template v-if="isReady"> · Last update: {{ partner.updatedOn }}</template>
                </p>
              </div>
            </div>
            <div v-else class="rp__title-block">
              <h1 id="risk-pulse-title" ref="titleHeading" class="rp__title" tabindex="-1">
                {{ verifiedCompany.name }}
              </h1>
              <!-- Only the latest month has a sync date; earlier months are prototype history. -->
              <p v-if="isReady && monthIndex === 0" class="rp__subtitle">
                Last update: {{ riskPulseUpdatedAt }}
              </p>
            </div>
            <div v-if="isReady" class="rp__actions">
              <!-- A partner shares one report; the month history is the signed-in company's own. -->
              <span v-if="!partner" class="rp__month">
                <select v-model="monthKey" class="rp__month-select" aria-label="Report month">
                  <option v-for="item in riskPulseMonths" :key="item.key" :value="item.key">
                    {{ item.label }}
                  </option>
                </select>
                <img
                  class="rp__month-chevron"
                  src="/icons/ui-actions/expand-more.svg"
                  alt=""
                  aria-hidden="true"
                />
              </span>
              <Button
                as="a"
                variant="outline"
                color="neutral"
                size="small"
                :href="reportUrl"
                target="_blank"
                rel="noopener"
              >
                <!-- One demo file for every month; only the month in the label follows the selection. -->
                {{ partner ? 'Download PDF' : `${month.label} report` }}
                <span class="rp__download-icon" aria-hidden="true"></span>
                <span class="sr-only">(opens in a new tab)</span>
              </Button>
            </div>
          </div>
        </header>

        <p v-if="partner && isReady" class="rp__shared" role="note">
          <span class="rp__shared-icon" aria-hidden="true"></span>
          <span>
            <strong>{{ partner.name }}</strong> shared this report with you. Read only, until {{ partner.accessUntil }}.
          </span>
        </p>

        <nav v-if="isReady" class="rp__nav" aria-label="Page sections">
      <ul ref="navList" class="rp__nav-list">
        <li v-for="chapter in chapters" :key="chapter.id">
          <a
            class="rp__nav-link"
            :href="`#${chapter.id}`"
            :aria-current="activeId === chapter.id ? 'location' : undefined"
            @click.prevent="jumpTo(chapter.id)"
          >
            {{ chapter.label }}
          </a>
        </li>
        <li
          class="rp__nav-indicator"
          :class="{ 'rp__nav-indicator--ready': indicator.ready }"
          :style="{ width: `${indicator.width}px`, transform: `translateX(${indicator.x}px)` }"
          aria-hidden="true"
        ></li>
      </ul>
    </nav>

    <section
      :id="chapters[0].id"
      class="rp__chapter rp__verdict"
      :aria-busy="view === 'syncing'"
      aria-labelledby="rp-verdict-title"
    >
      <div class="rp__gauge">
        <RiskGauge :score="isReady ? overall : null" />
      </div>
      <div class="rp__verdict-copy">
        <h2 id="rp-verdict-title" class="rp__headline" tabindex="-1">{{ verdictCopy.headline }}</h2>
        <p class="rp__text">{{ verdictCopy.body }}</p>
        <div v-if="view === 'empty'">
          <Button type="button" @click="openDjpDrawer('risk-pulse')">Connect tax data</Button>
        </div>
        <div v-else-if="view === 'error'">
          <Button type="button" variant="outline" color="neutral" @click="setRiskPulse('ready')">Try again</Button>
        </div>
        <div v-else-if="view === 'revoked'">
          <Button type="button" variant="outline" color="neutral" @click="openPartners()">Back to Partners</Button>
        </div>
        <p v-if="isReady" class="rp__note">
          <span v-if="overallDelta !== null" class="rp__delta" :class="`rp__delta--${deltaTone(overallDelta)}`">
            {{ overallDelta === 0 ? 'No change' : formatDelta(overallDelta) }} vs {{ previousMonth?.label }}
          </span>
          <span v-if="overallDelta !== null" aria-hidden="true"> · </span>
          Based on {{ counts.scored }} of {{ counts.total }} indicators
        </p>
      </div>
    </section>

    <!-- No report yet: the page's own cards, with their real titles, waiting for data. Only syncing pulses. -->
    <template v-if="view === 'syncing' || view === 'empty'">
      <div class="rp__pair rp__pair--wait" :class="{ 'rp__wait-live': view === 'syncing' }" aria-hidden="true">
        <section v-for="story in stories" :key="story.id" class="rp__card rp__wait-card">
          <h2 class="rp__h2">{{ story.title }}</h2>
          <div v-for="row in 3" :key="row" class="rp__wait-row">
            <span class="rp__ph rp__ph--title"></span>
            <span class="rp__ph"></span>
          </div>
        </section>
      </div>
      <section
        class="rp__card rp__wait-card rp__chapter"
        :class="{ 'rp__wait-live': view === 'syncing' }"
        aria-hidden="true"
      >
        <h2 class="rp__h2">{{ chapters[2].label }}</h2>
        <div v-for="area in areas" :key="area.id" class="rp__wait-row rp__wait-row--area">
          <span class="rp__ph rp__ph--title"></span>
          <span class="rp__ph rp__ph--score"></span>
        </div>
      </section>
    </template>

    <template v-if="isReady">
    <div
      :id="chapters[1].id"
      class="rp__pair"
      :style="{ '--rp-rows': String(pairRows), '--rp-rows-content': String(pairRows - 1) }"
    >
    <section
      v-for="story in stories"
      :id="story.id"
      :key="story.id"
      class="rp__chapter rp__card rp__cell"
      :aria-labelledby="`${story.id}-title`"
    >
      <h2 :id="`${story.id}-title`" class="rp__h2" tabindex="-1">{{ story.title }}</h2>
      <ul class="rp__rows">
        <li v-for="category in story.categories" :key="category.id">
          <RiskFactorRow :title="category.name" :score="category.score">
            <p class="rp__text">{{ dataPointCount(category.name, story.tone) }}</p>
            <!-- Up to three data points that back the claim; the paired rows stay level on the subgrid. -->
            <div v-if="evidence(category.name, story.tone).length" class="rp__evidence">
              <RiskIndicatorList
                compact
                :indicators="evidence(category.name, story.tone)"
                :label="`Data points in ${category.name}`"
              />
            </div>
          </RiskFactorRow>
        </li>
      </ul>
    </section>
    </div>

    <section :id="chapters[2].id" class="rp__chapter rp__card" aria-labelledby="rp-breakdown-title">
      <h2 id="rp-breakdown-title" class="rp__h2" tabindex="-1">{{ chapters[2].label }}</h2>
      <div class="rp__breakdown">
      <Accordion type="multiple">
        <AccordionItem v-for="area in areas" :key="area.id" :value="area.id">
          <AccordionTrigger>
            <RiskScoreHead
              :title="area.id === 'portfolio' ? 'Industry' : originalAreaLabel(area.name)"
              :icon="getLayerVisual(area.id)?.icon"
              :icon-tone="getLayerVisual(area.id)?.tone"
              :score="area.score"
              :delta="areaDelta(area.id)"
              :delta-label="previousMonth?.label.split(' ')[0]"
            />
          </AccordionTrigger>
          <AccordionContent>
            <RiskAreaTable :area="area" :report="report" />
          </AccordionContent>
        </AccordionItem>
      </Accordion>
      </div>
    </section>

    <section v-if="!partnerId" :id="chapters[3].id" class="rp__chapter rp__card" aria-labelledby="rp-improve-title">
      <div class="rp__improve">
        <h2 id="rp-improve-title" class="rp__h2" tabindex="-1">{{ chapters[3].label }}</h2>
        <ol class="rp__steps">
          <!-- The same three categories as Needs attention, each with its weakest data points. -->
          <li v-for="category in stories[1].categories" :key="category.id" class="rp__step">
            <div class="rp__step-copy">
              <p class="rp__step-title">{{ category.name }}</p>
              <p class="rp__text">{{ describeDataPoints(evidence(category.name, 'weakness')) }}</p>
              <p class="rp__note">{{ dataPointCount(category.name, 'weakness') }}</p>
            </div>
          </li>
        </ol>
        <div class="rp__contact">
          <div class="rp__contact-copy">
            <p class="rp__step-title">Need help improving your score?</p>
            <p class="rp__text">Our team can walk you through the steps that fit your business.</p>
          </div>
          <Button variant="outline" color="neutral" type="button" class="rp__contact-action" @click="contactUs">
            Contact us
          </Button>
        </div>
      </div>
    </section>

    </template>
    <span ref="endMarker" aria-hidden="true"></span>
      </div>

      <aside v-if="showPartnerSidebar" class="rp__aside" aria-label="Partner scores">
        <section
          v-if="sharedPartnersCount > 0"
          class="rp__partners-sidebar-card"
          aria-labelledby="rp-partners-title"
        >
          <div class="rp__partners-sidebar-head">
            <h2 id="rp-partners-title" class="rp__partners-sidebar-title" tabindex="-1">Partner scores</h2>
            <span class="rp__partners-sidebar-meta">{{ sharedPartnersCount }} of {{ partners.length }} shared</span>
          </div>
          <ul class="rp__partners-sidebar-list">
            <li v-for="item in previewPartners" :key="item.id">
              <button
                type="button"
                class="rp__partners-sidebar-item"
                @click="item.status === 'unlocked' ? openPartnerReport(item.id) : openPartners()"
              >
                <span class="rp__partners-sidebar-avatar" aria-hidden="true">{{ item.initials }}</span>
                <span class="rp__partners-sidebar-name">{{ item.name }}</span>
                <span v-if="item.status === 'unlocked'" class="rp__partners-sidebar-score">
                  <RiskBandChip :score="item.score" />
                  <span class="rp__partners-sidebar-num">{{ item.score.toFixed(1) }}</span>
                </span>
                <RiskStatusPill
                  v-else-if="item.status === 'pending'"
                  tone="warning"
                  label="Pending"
                />
                <RiskStatusPill
                  v-else-if="item.status === 'declined'"
                  tone="error"
                  label="Declined"
                />
                <span v-else class="rp__partners-sidebar-muted">Locked</span>
              </button>
            </li>
          </ul>
          <Button variant="link" type="button" class="rp__see-all" @click="openPartners()">
            See all {{ partners.length }} partners
          </Button>
        </section>

        <RiskPartnerEmptyBanner
          v-else
          compact
          :partners="partners"
          heading-id="rp-partners-title"
          @explore="openPartners()"
          @how-it-works="partnerOnboardingOpen = true"
        />

        <section
          class="rp__next-card"
          aria-labelledby="rp-next-title"
          @click="openApply({ kind: 'product', productId: 'ar', onboarding: true })"
        >
          <div class="rp__next-copy-wrap">
            <div class="rp__next-brand-row">
              <img
                src="/logo/logo-credor-lockup-full-color-24px.svg"
                alt="Credor"
                class="rp__next-logo"
              />
              <span class="rp__next-eyebrow">Financing</span>
            </div>

            <div class="rp__next-copy">
              <h2 id="rp-next-title" class="rp__next-title">Get up to 5 Billion Invoice financing</h2>
              <p class="rp__next-sub">
                Companies in the {{ band }} band may qualify for preferential Credor financing rates.
              </p>
            </div>
          </div>

          <div class="rp__next-stage">
            <div class="rp__next-shot" aria-hidden="true">
              <div class="rp__next-macbar">
                <span class="rp__next-dots">
                  <span class="rp__next-dot rp__next-dot--red"></span>
                  <span class="rp__next-dot rp__next-dot--yellow"></span>
                  <span class="rp__next-dot rp__next-dot--green"></span>
                </span>
                <span class="rp__next-url">
                  <span class="rp__next-url-lock"></span>
                  <span>credor.achilles.id/financing</span>
                </span>
              </div>

              <div class="rp__next-canvas">
                <div class="rp__next-scaled">
                  <div class="rp__next-mock-head">
                    <span class="rp__next-mock-eyebrow">Credor · Financing solutions</span>
                    <span class="rp__next-mock-limit">Up to Rp5B limit</span>
                  </div>

                  <div class="rp__next-mock-grid">
                    <div class="rp__next-mock-card rp__next-mock-card--active">
                      <div class="rp__next-mock-tag">
                        <span class="rp__next-mock-dot"></span>
                        <span>AR Financing</span>
                      </div>
                      <div class="rp__next-mock-row">
                        <span class="rp__next-mock-avatar">SL</span>
                        <div class="rp__next-mock-info">
                          <span class="rp__next-mock-name">PT Sinar Logistik</span>
                          <span class="rp__next-mock-amount">
                            <strong>Rp120 jt</strong> unpaid invoice
                          </span>
                          <span class="rp__next-mock-meta">INV-0142 · due in 18 days</span>
                          <span class="rp__next-mock-action">Get paid today</span>
                        </div>
                      </div>
                    </div>

                    <div class="rp__next-mock-card">
                      <div class="rp__next-mock-tag">
                        <span class="rp__next-mock-dot"></span>
                        <span>AP Financing</span>
                      </div>
                      <div class="rp__next-mock-row">
                        <span class="rp__next-mock-avatar">MK</span>
                        <div class="rp__next-mock-info">
                          <span class="rp__next-mock-name">PT Mitra Kemasan</span>
                          <span class="rp__next-mock-amount">
                            <strong>Rp85 jt</strong> bill due
                          </span>
                          <span class="rp__next-mock-meta">Bill due in 12 days</span>
                          <span class="rp__next-mock-action">Pay now, repay later</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div class="rp__next-stage-overlay">
              <div class="rp__next-actions">
                <Button
                  type="button"
                  size="small"
                  class="rp__next-cta"
                  @click.stop="openApply({ kind: 'product', productId: 'ar', onboarding: true })"
                >
                  Apply for financing
                  <template #trailingIcon>
                    <span class="rp__next-arrow" aria-hidden="true"></span>
                  </template>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </aside>
    </div>

    <RiskPartnerOnboardingDialog
      v-if="!partnerId"
      v-model:open="partnerOnboardingOpen"
      @browse="openPartners()"
    />
  </div>
</template>

<style scoped>
.rp {
  display: flex;
  width: 100%;
  min-width: 0;
  max-width: 800px;
  flex-direction: column;
  margin-inline: auto;
  /* Clearance for the pinned top bar and tabs, so an anchor jump never lands under it. */
  --rp-bar-offset: calc(var(--component-topbar-height) + var(--primitives-padding-12));
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-body), sans-serif;
}

.rp--with-sidebar {
  max-width: none;
}

.rp__layout {
  display: grid;
  min-width: 0;
  grid-template-columns: minmax(0, 1fr) 320px;
  align-items: start;
  row-gap: var(--primitives-padding-5);
  column-gap: var(--primitives-padding-6);
}

.rp__main {
  display: flex;
  min-width: 0;
  flex-direction: column;
}

.rp__aside {
  position: sticky;
  top: calc(var(--component-topbar-height) + var(--primitives-padding-4));
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: var(--primitives-padding-4);
}

.rp__next-card {
  --rp-ease: cubic-bezier(0.22, 1, 0.36, 1);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-lg);
  cursor: pointer;
  transition: box-shadow 0.2s var(--rp-ease);
  background:
    radial-gradient(
      ellipse 110% 65% at 50% 88%,
      var(--semantic-bg-info-ach-color-bg-info-surface) 0%,
      transparent 74%
    ),
    var(--component-card-background);
}

.rp__next-card:hover,
.rp__next-card:focus-within {
  box-shadow: var(--semantic-elevation-ach-elevation-2);
}

.rp__next-copy-wrap {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-4);
}

.rp__next-brand-row {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.rp__next-logo {
  width: auto;
  height: 16px;
  flex: 0 0 auto;
}

.rp__next-eyebrow {
  padding-left: var(--primitives-padding-2);
  border-left: var(--primitives-border-width-default) solid var(--component-card-border);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
  letter-spacing: 0.04em;
  line-height: var(--primitives-line-heights-2xs);
  text-transform: uppercase;
}

.rp__next-copy {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.rp__next-rate-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-2);
}

.rp__next-title {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-base);
  font-weight: 700;
  line-height: var(--primitives-line-heights-base);
}

.rp__next-rate {
  font-variant-numeric: tabular-nums;
}

.rp__next-sub {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-sm);
}

.rp__next-points {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
  margin: 0;
  padding: 0;
  list-style: none;
}

.rp__next-point {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.rp__next-check {
  width: var(--primitives-padding-4);
  height: var(--primitives-padding-4);
  flex: 0 0 var(--primitives-padding-4);
  background: var(--semantic-text-success-ach-color-text-success);
  mask: url('/icons/ui-actions/check-circle.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/check-circle.svg') center / contain no-repeat;
}

.rp__next-stage-overlay {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--primitives-padding-4);
  background: color-mix(in srgb, var(--component-card-background) 60%, transparent);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s var(--rp-ease);
}

.rp__next-card:hover .rp__next-stage-overlay,
.rp__next-card:focus-within .rp__next-stage-overlay {
  opacity: 1;
  pointer-events: auto;
}

.rp__next-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  transform: translateY(4px);
  transition: transform 0.2s var(--rp-ease);
}

.rp__next-card:hover .rp__next-actions,
.rp__next-card:focus-within .rp__next-actions {
  transform: translateY(0);
}

.rp__next-cta.ach-button--outlined.ach-button--color-neutral {
  border-color: var(--component-card-border);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-card-background);
}

.rp__next-arrow {
  display: block;
  width: var(--component-button-size-small-icon-size);
  height: var(--component-button-size-small-icon-size);
  background: currentColor;
  mask: url('/icons/ui-actions/arrow-forward.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/arrow-forward.svg') center / contain no-repeat;
}

.rp__next-stage {
  position: relative;
  min-width: 0;
  min-height: 156px;
}

.rp__next-shot {
  position: absolute;
  top: var(--primitives-padding-1);
  left: var(--primitives-padding-4);
  right: calc(-1 * var(--primitives-padding-4));
  bottom: calc(-1 * var(--primitives-padding-4));
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-md) 0 0 0;
  background: var(--component-card-background);
  box-shadow: var(--semantic-elevation-ach-elevation-2);
  transition: filter 0.2s var(--rp-ease);
}

.rp__next-card:hover .rp__next-shot,
.rp__next-card:focus-within .rp__next-shot {
  filter: blur(3px);
}

.rp__next-macbar {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-3);
  padding: 6px var(--primitives-padding-3);
  border-bottom: var(--primitives-border-width-default) solid var(--component-card-border);
  background: var(--semantic-bg-ach-color-bg-canvas);
}

.rp__next-dots {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 4px;
}

.rp__next-dot {
  width: 7px;
  height: 7px;
  border-radius: var(--primitives-border-radius-infinite);
}

.rp__next-dot--red {
  background: var(--component-risk-score-meter-low-strong);
}

.rp__next-dot--yellow {
  background: var(--component-risk-score-meter-good-strong);
}

.rp__next-dot--green {
  background: var(--component-risk-score-meter-excellent-strong);
}

.rp__next-url {
  display: inline-flex;
  flex: 0 1 184px;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin-left: var(--primitives-padding-2);
  padding: 2px var(--primitives-padding-2);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-sm);
  background: var(--component-card-background);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  white-space: nowrap;
}

.rp__next-url-lock {
  width: 9px;
  height: 9px;
  flex: 0 0 9px;
  background: currentColor;
  mask: url('/icons/common-actions/lock.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/common-actions/lock.svg') center / contain no-repeat;
}

.rp__next-canvas {
  position: relative;
  flex: 1;
  overflow: hidden;
  padding: var(--primitives-padding-3) var(--primitives-padding-4);
}

.rp__next-scaled {
  width: 600px;
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-3);
  transform: scale(0.5);
  transform-origin: top left;
}

.rp__next-mock-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.rp__next-mock-eyebrow {
  color: var(--semantic-text-ach-color-text-link);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.rp__next-mock-limit {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.rp__next-mock-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--primitives-padding-3);
}

.rp__next-mock-card {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-md);
  background: var(--component-card-background);
}

.rp__next-mock-card--active {
  box-shadow: var(--semantic-elevation-ach-elevation-1);
}

.rp__next-mock-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.rp__next-mock-dot {
  width: 6px;
  height: 6px;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-text-ach-color-text-link);
}

.rp__next-mock-row {
  display: flex;
  align-items: flex-start;
  gap: var(--primitives-padding-3);
}

.rp__next-mock-avatar {
  display: grid;
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  place-items: center;
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-canvas);
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 700;
}

.rp__next-mock-info {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
}

.rp__next-mock-name {
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 600;
}

.rp__next-mock-amount {
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-sm);
  font-variant-numeric: tabular-nums;
}

.rp__next-mock-meta {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
}

.rp__next-mock-action {
  margin-top: 2px;
  color: var(--semantic-text-ach-color-text-link);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
}

.rp__next-note {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  line-height: var(--primitives-line-heights-xs);
}

.rp__partners-sidebar-card {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-4);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-lg);
  background: var(--component-card-background);
}

.rp__partners-sidebar-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--primitives-padding-2);
}

.rp__partners-sidebar-title {
  margin: 0;
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-base);
  font-weight: 700;
  line-height: var(--primitives-line-heights-base);
}

.rp__partners-sidebar-title:focus {
  outline: none;
}

.rp__partners-sidebar-meta {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
  white-space: nowrap;
}

.rp__partners-sidebar-list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.rp__partners-sidebar-list > li + li {
  border-top: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
}

.rp__partners-sidebar-item {
  display: flex;
  width: 100%;
  min-width: 0;
  align-items: center;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-2) 0;
  border: 0;
  background: none;
  color: inherit;
  cursor: pointer;
  font: inherit;
  text-align: left;
}

.rp__partners-sidebar-item:hover .rp__partners-sidebar-name {
  color: var(--semantic-text-ach-color-text-link);
}

.rp__partners-sidebar-item:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-text-ach-color-text-link);
  outline-offset: 2px;
  border-radius: var(--primitives-border-radius-xs);
}

.rp__partners-sidebar-avatar {
  display: grid;
  width: 24px;
  height: 24px;
  flex: 0 0 24px;
  place-items: center;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
}

.rp__partners-sidebar-name {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  line-height: var(--primitives-line-heights-xs);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rp__partners-sidebar-score {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: var(--primitives-padding-1);
}

.rp__partners-sidebar-num {
  font-size: var(--primitives-font-sizes-xs);
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

.rp__partners-sidebar-muted {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
}

.rp__see-all {
  align-self: flex-start;
  padding: 0;
}

/* Header */
.rp__header {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--primitives-padding-1);
  padding-bottom: var(--primitives-padding-4);
}

.rp__topbar {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  margin-bottom: var(--primitives-padding-2);
}

.rp__back {
  display: inline-flex;
  align-self: flex-start;
  align-items: center;
  gap: var(--primitives-padding-1);
  margin-bottom: var(--primitives-padding-2);
  padding: var(--primitives-padding-1) 0;
  border: 0;
  border-radius: var(--primitives-border-radius-xs);
  background: none;
  color: var(--semantic-text-ach-color-text-secondary);
  cursor: pointer;
  font-family: inherit;
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 500;
  line-height: var(--primitives-line-heights-sm);
}

.rp__back--icon {
  align-self: center;
  justify-content: center;
  width: var(--primitives-padding-7);
  height: var(--primitives-padding-7);
  margin-bottom: 0;
  padding: 0;
}

.rp__back:hover {
  color: var(--semantic-text-ach-color-text-default);
}

.rp__back--icon:hover {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
}

.rp__back-icon,
.rp__download-icon {
  width: var(--primitives-padding-4);
  height: var(--primitives-padding-4);
  flex: 0 0 var(--primitives-padding-4);
  background: currentcolor;
}

.rp__back-icon {
  mask: url('/icons/ui-actions/arrow-back.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/arrow-back.svg') center / contain no-repeat;
}

.rp__title-row {
  display: flex;
  width: 100%;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--primitives-padding-2) var(--primitives-padding-6);
}

.rp__logo {
  display: block;
  height: 20px;
  width: auto;
}

.rp__title {
  margin: 0;
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-2xl);
  font-weight: 700;
  line-height: var(--primitives-line-heights-2xl);
}

.rp__title-block--partner {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-4);
}

.rp__eyebrow {
  margin: 0;
  color: var(--semantic-text-ach-color-text-link);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  letter-spacing: 0.04em;
  line-height: var(--primitives-line-heights-xs);
  text-transform: uppercase;
}

/* Says whose report this is before any score, on the illustration tint the consent flow uses. */
.rp__shared {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  margin: 0 0 var(--primitives-padding-4);
  padding: var(--primitives-padding-3) var(--primitives-padding-4);
  border: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-illustration);
  border-radius: var(--primitives-border-radius-md);
  background: var(--semantic-bg-ach-color-bg-illustration-tint);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.rp__shared-icon {
  width: 16px;
  height: 16px;
  flex: 0 0 16px;
  background: var(--semantic-text-ach-color-text-link);
  mask: url('/icons/common-actions/visibility.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/common-actions/visibility.svg') center / contain no-repeat;
}

.rp__subtitle {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.rp__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--primitives-padding-2);
}

/* A native select dressed as the grey outlined small button; the chevron ignores clicks. */
.rp__month {
  display: inline-flex;
  position: relative;
  align-items: center;
  color: var(--component-button-outlined-neutral-text);
}

/* A real image above the select (z-index), like the sidebar's chevron, so no browser can paint the control over it. */
.rp__month-chevron {
  position: absolute;
  z-index: 1;
  right: var(--component-button-size-small-padding-inline);
  width: var(--component-button-size-small-icon-size);
  height: var(--component-button-size-small-icon-size);
  pointer-events: none;
}

.rp__month-select {
  height: var(--component-button-size-small-height);
  padding-block: var(--component-button-size-small-padding-block);
  padding-inline: var(--component-button-size-small-padding-inline)
    calc(
      var(--component-button-size-small-padding-inline) + var(--component-button-size-small-icon-size) +
        var(--component-button-size-small-gap)
    );
  border: var(--primitives-border-width-default) solid var(--component-button-outlined-neutral-border);
  border-radius: var(--component-button-solid-radius);
  background: var(--component-button-outlined-neutral-bg);
  color: inherit;
  font: inherit;
  font-size: var(--component-button-size-small-font-size);
  font-variant-numeric: tabular-nums;
  font-weight: 500;
  line-height: var(--component-button-size-small-line-height);
  cursor: pointer;
  appearance: none;
}

.rp__month-select:hover {
  background: var(--component-button-outlined-neutral-bg-hover);
}

.rp__month-select:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--component-input-border-focus);
  outline-offset: var(--primitives-border-width-2);
}

/* Month-on-month change: the sign carries the meaning, the colour only reinforces it. */
.rp__delta {
  font-weight: 600;
}

/* Neutral when up: the + sign carries it, and green would read as another band colour. */
.rp__delta--up {
  color: var(--semantic-text-ach-color-text-default);
}

.rp__delta--down {
  color: var(--semantic-text-error-ach-color-text-error);
}

.rp__download-icon {
  mask: url('/icons/ui-actions/download.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/download.svg') center / contain no-repeat;
}

.rp__back:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-text-ach-color-text-link);
  outline-offset: var(--primitives-border-width-2);
}

/* The nav list and the accordion region clip overflow, so these rings sit inside the box. */
.rp__nav-link:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-text-ach-color-text-link);
  outline-offset: calc(-1 * var(--primitives-border-width-2));
}

.rp__title:focus,
.rp__h2:focus,
.rp__headline:focus {
  outline: none;
}

/* Not ready: placeholders keep the shape of the report */
.rp__pair.rp__pair--wait {
  grid-template-rows: none;
  margin-top: var(--primitives-padding-6);
}

.rp__card.rp__wait-card {
  position: relative;
  /* This card has no data yet: the real border goes invisible (it keeps the size) and a dashed one is drawn over it. */
  border-color: transparent;
}

/* CSS dashes scale with border width, so the dashes are an SVG mask (8px dash, 6px gap) filled with the border colour. */
.rp__card.rp__wait-card::before {
  position: absolute;
  inset: calc(-1 * var(--primitives-border-width-default));
  border-radius: var(--primitives-border-radius-lg);
  background: var(--component-card-border);
  content: '';
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3Crect width='100%25' height='100%25' rx='16' fill='none' stroke='black' stroke-width='2' stroke-dasharray='8 6'/%3E%3C/svg%3E");
  -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3Crect width='100%25' height='100%25' rx='16' fill='none' stroke='black' stroke-width='2' stroke-dasharray='8 6'/%3E%3C/svg%3E");
  pointer-events: none;
}

.rp__wait-card {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-4);
}

.rp__wait-row {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
}

.rp__wait-row--area {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
}

.rp__ph {
  display: block;
  width: 100%;
  height: var(--primitives-padding-3);
  border-radius: var(--primitives-border-radius-sm);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
}

.rp__ph--title {
  width: 55%;
  height: var(--primitives-padding-4);
}

.rp__ph--score {
  width: 96px;
}

@media (prefers-reduced-motion: no-preference) {
  .rp__wait-live .rp__ph {
    animation: rp-wait var(--semantic-motion-duration-spin) ease-in-out infinite alternate;
  }
}

@keyframes rp-wait {
  from {
    opacity: 1;
  }
  to {
    opacity: 0.45;
  }
}

/* Sticky chapter nav */
/* Pins under the sticky top bar, so the two read as one header. */
.rp__nav {
  position: sticky;
  z-index: 2;
  top: var(--component-topbar-height);
  border-bottom: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
  background: var(--semantic-bg-ach-color-bg-surface);
}

.rp__nav-list {
  position: relative;
  display: flex;
  gap: var(--primitives-padding-6);
  margin: 0;
  padding: 0;
  overflow-x: auto;
  list-style: none;
  scrollbar-width: none;
}

.rp__nav-link {
  display: block;
  /* The bottom padding includes the 2px the underline used to take as a border, so tab height is unchanged. */
  padding: var(--primitives-padding-3) var(--primitives-padding-1)
    calc(var(--primitives-padding-2) + var(--primitives-border-width-2));
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 500;
  line-height: var(--primitives-line-heights-sm);
  text-decoration: none;
  white-space: nowrap;
}

.rp__nav-link:hover,
.rp__nav-link[aria-current='location'] {
  color: var(--semantic-text-ach-color-text-default);
}

/* The one underline that slides to the active tab. */
.rp__nav-indicator {
  position: absolute;
  bottom: 0;
  left: 0;
  height: var(--primitives-border-width-2);
  background: var(--semantic-text-ach-color-text-default);
  pointer-events: none;
}

@media (prefers-reduced-motion: no-preference) {
  .rp__nav-indicator--ready {
    transition:
      transform var(--semantic-motion-duration-base) var(--semantic-motion-easing-emphasized),
      width var(--semantic-motion-duration-base) var(--semantic-motion-easing-emphasized);
  }
}

/* Chapters: spacing and flow; chapters that render as cards add .rp__card. */
.rp__chapter {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-6);
  padding: var(--primitives-padding-10) 0;
  /* Keeps the heading clear of the sticky nav after an anchor jump. */
  scroll-margin-top: var(--rp-bar-offset);
}

/* The card chapters share one recipe, the same one the Credor cards use. */
.rp__card {
  box-sizing: border-box;
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-lg);
  background: var(--component-card-background);
  padding: var(--primitives-padding-6) var(--primitives-padding-8);
}

/* Cards sit 24px apart, the same gap as between the two highlight cards (never the cells inside the pair). */
.rp__chapter.rp__card:not(.rp__cell) {
  margin-top: var(--primitives-padding-6);
}

.rp__chapter-banner {
  margin-top: var(--primitives-padding-6);
  scroll-margin-top: var(--rp-bar-offset);
}

/*
 * Two chapters as cards. Both cells share the pair's row tracks (subgrid), so the category
 * rows line up: a row starts at the same y in both columns, however uneven the two stories are.
 */
.rp__pair {
  display: grid;
  /* Same clearance as a chapter when the nav jumps to a pair. */
  scroll-margin-top: var(--rp-bar-offset);
  grid-template-columns: repeat(2, minmax(0, 1fr));
  /* 1 heading track + 1 per category, set inline from the stories (--rp-rows vs --rp-rows-content). */
  grid-template-rows: repeat(var(--rp-rows, 4), minmax(0, auto));
  column-gap: var(--primitives-padding-6);
}

.rp__cell {
  display: grid;
  min-width: 0;
  /* No container-type here: layout containment turns a subgrid into a plain grid, so the two lists never shared rows. */
  grid-row: span var(--rp-rows, 4);
  grid-template-rows: subgrid;
  /* A subgrid with its own row gap offsets its edge rows against the pair's tracks, which put the two lists out of step. */
  row-gap: 0;
}

/* Figma: 24px from the card title to the first category, as margin so it is part of the shared heading track. */
.rp__cell > .rp__h2 {
  margin-bottom: var(--primitives-padding-6);
}

/* The list covers every category track; the heading takes the first one. */
.rp__cell > .rp__rows {
  display: grid;
  row-gap: 0;
  grid-row: span var(--rp-rows-content, 3);
  grid-template-rows: subgrid;
}


/* Section labels sit a step below the page title so the verdict headline is the one large line. */
.rp__h2 {
  margin: 0;
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-lg);
  font-weight: 600;
  line-height: var(--primitives-line-heights-lg);
}

.rp__headline {
  margin: 0;
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-xl);
  font-weight: 600;
  line-height: var(--primitives-line-heights-xl);
  text-wrap: balance;
}

.rp__text {
  max-width: 64ch;
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.rp__note {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  font-variant-numeric: tabular-nums;
  line-height: var(--primitives-line-heights-2xs);
}

/* 1 Verdict */
.rp__verdict {
  display: grid;
  grid-template-columns: minmax(0, 280px) minmax(0, 1fr);
  align-items: center;
  gap: var(--primitives-padding-8);
}

.rp__verdict-copy {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-3);
}

/* 2 to 4 factor rows */
.rp__rows {
  display: flex;
  margin: 0;
  padding: 0;
  flex-direction: column;
  list-style: none;
}

/* Figma: 24px above and 24px below every divider; the card's own padding closes the last row. */
.rp__rows > li {
  padding: var(--primitives-padding-6) 0;
  /* The row heads switch to their narrow layout by the width of their own row. */
  container-type: inline-size;
}

.rp__rows > li + li {
  border-top: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
}

.rp__rows > li:first-child {
  padding-top: 0;
}

.rp__rows > li:last-child {
  padding-bottom: 0;
}

.rp__evidence {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: var(--primitives-padding-2);
}

/* A container, so the area rows stack on a phone like the highlight rows do. */
.rp__breakdown {
  container-type: inline-size;
}

/* The hover pill reaches past the text on both sides, so the row text stays aligned with the card. */
.rp__breakdown :deep(.ach-accordion-trigger) {
  width: calc(100% + var(--primitives-padding-8));
  margin-inline: calc(var(--primitives-padding-4) * -1);
  padding-inline: var(--primitives-padding-4);
  border-radius: var(--primitives-border-radius-lg);
}

/* 5 How to improve */
/* The steps are what the owner can act on, so the card carries the whole section. */
.rp__improve,
.rp__partners-head {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
}

.rp__contact {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-3) var(--primitives-padding-4);
  margin-top: var(--primitives-padding-5);
  padding-top: var(--primitives-padding-5);
  border-top: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
}

.rp__contact-copy {
  display: flex;
  min-width: 0;
  flex: 1 1 240px;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.rp__contact-copy p {
  margin: 0;
}

.rp__contact-action:deep(.ach-button),
.rp__contact-action.ach-button {
  border-radius: var(--primitives-border-radius-infinite);
}

.rp__steps {
  display: flex;
  margin: 0;
  padding: 0;
  flex-direction: column;
  counter-reset: rp-step;
  list-style: none;
}

.rp__step {
  display: grid;
  grid-template-columns: var(--primitives-padding-8) minmax(0, 1fr);
  padding: var(--primitives-padding-4) 0;
  counter-increment: rp-step;
}

.rp__step + .rp__step {
  border-top: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
}

.rp__step::before {
  content: counter(rp-step);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  line-height: var(--primitives-line-heights-sm);
}

.rp__step-copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--primitives-padding-1);
}

.rp__step-title {
  margin: 0;
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 500;
  line-height: var(--primitives-line-heights-sm);
}

/* Closing */
.rp__closing {
  align-items: flex-start;
  gap: var(--primitives-padding-4);
}

.rp__closing .rp__text {
  margin-bottom: var(--primitives-padding-2);
}

@container app-workspace (max-width: 880px) {
  .rp__layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .rp__aside {
    position: static;
  }
}

@container app-workspace (max-width: 720px) {
  .rp__pair {
    grid-template-columns: minmax(0, 1fr);
    /* Cards stack: killed row tracks and gap between the cards. */
    row-gap: var(--primitives-padding-6);
    grid-template-rows: none;
  }

  .rp__cell {
    display: block;
    grid-row: auto;
    grid-template-rows: none;
  }

  .rp__cell > .rp__rows {
    display: flex;
    flex-direction: column;
    grid-row: auto;
    grid-template-rows: none;
  }
}

@container app-workspace (max-width: 560px) {
  .rp__verdict {
    grid-template-columns: minmax(0, 1fr);
  }

  /* One step smaller on a phone so the headline holds two lines. */
  .rp__headline {
    font-size: var(--primitives-font-sizes-lg);
    line-height: var(--primitives-line-heights-lg);
  }

  .rp__gauge {
    width: 100%;
    max-width: 280px;
    margin-inline: auto;
  }
}
</style>
