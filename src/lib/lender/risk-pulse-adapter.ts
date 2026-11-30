import { ref } from 'vue'
import {
  formatScore,
  riskBands,
  roundScore,
  scoreBandIndex,
  type RiskPulseCategory,
  type RiskPulseIndicator,
  type RiskPulseLayer,
  type RiskPulseReport,
} from '@/lib/risk-pulse'
import {
  activeScoringProfile,
  evaluateDatapointObservation,
  observeDatapointForEntity,
} from './risk-pulse-config'
import type {
  CounterpartyRisk,
  LenderRiskArea,
  LenderRiskCategoryScore,
  LenderRiskProfile,
  LenderRiskSignal,
  LenderRiskSnapshot,
  LenderScoringProfile,
  LoanRiskTracking,
} from './types'

/**
 * Prototype adapter: derives a coherent, deterministic Risk Pulse profile (including all 106
 * indicators from the Risk Pulse report) from any lead, loan or counterparty id using the
 * lender's active custom RiskPulse scoring profile & criteria.
 */

function hash(value: string): number {
  return [...value].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7)
}

function clamp(score: number): number {
  return roundScore(Math.min(5, Math.max(1, score)))
}

function titleCase(value: string): string {
  return value.toLowerCase().replace(/(^|\s)\S/g, (char) => char.toUpperCase())
}

export function bandLabel(score: number): string {
  return riskBands[scoreBandIndex(score)]
}

const VERDICTS = [
  'High risk. Repayment capacity is weak and needs strong collateral.',
  'Elevated risk. Several areas need attention before approving.',
  'Moderate risk. Acceptable with standard terms and monitoring.',
  'Healthy profile. Repayment signals are consistent.',
  'Strong profile. Consistent repayment and trade signals across areas.',
]

const MONTHS = ['Nov 2026', 'Oct 2026', 'Sep 2026']

interface EvaluatedMonth {
  overall: number
  report: RiskPulseReport
  areas: Array<{
    id: string
    layerName: string
    name: string
    weight: number
    score: number
    categories: LenderRiskCategoryScore[]
  }>
}

function evaluateEntityMonth(
  id: string,
  monthIndex: number,
  profile: LenderScoringProfile,
): EvaluatedMonth {
  const totalLayerWeight = profile.layers.reduce((sum, l) => sum + Math.max(0, l.weight), 0)
  const reportDatapoints: RiskPulseIndicator[] = []
  const reportCategories: RiskPulseCategory[] = []
  const reportLayers: RiskPulseLayer[] = []

  const areas = profile.layers.map((layer) => {
    const normalizedLayerWeight =
      totalLayerWeight > 0
        ? Math.max(0, layer.weight) / totalLayerWeight
        : 1 / Math.max(1, profile.layers.length)

    const layerCats = profile.categories.filter((c) => c.layerName === layer.name)
    const rawCatResults = layerCats.map((cat) => {
      const catDatapoints = profile.datapoints.filter(
        (dp) => dp.layerName === layer.name && dp.categoryName === cat.name,
      )
      let weightedScoreSum = 0
      let activeWeightSum = 0
      let activeCount = 0

      for (const dp of catDatapoints) {
        const obs = observeDatapointForEntity(id, dp, monthIndex)
        const dpScore = evaluateDatapointObservation(dp, obs)

        if (dp.active) {
          reportDatapoints.push({
            id: dp.id,
            layerName: dp.layerName,
            categoryName: dp.categoryName,
            name: dp.name,
            value: obs.rawReportValue,
            score: dpScore,
            weight: dp.weight,
            definition: dp.definition,
            whatIsGood: dp.whatIsGood,
            kind: dp.kind,
          })
        }

        if (dpScore !== null && dp.active && dp.weight > 0) {
          weightedScoreSum += dp.weight * dpScore
          activeWeightSum += dp.weight
          activeCount += 1
        }
      }

      const catScore =
        cat.weight > 0 && activeWeightSum > 0 ? clamp(weightedScoreSum / activeWeightSum) : null

      reportCategories.push({
        id: cat.id,
        layerName: cat.layerName,
        name: cat.name,
        weight: Math.max(0, cat.weight),
        score: catScore,
      })

      return {
        id: cat.id,
        layerName: cat.layerName,
        name: cat.name,
        weight: Math.max(0, cat.weight),
        score: catScore,
        activeIndicatorsCount: activeCount,
      }
    })

    const scoredCatWeightSum = rawCatResults
      .filter((c) => c.score !== null && c.weight > 0)
      .reduce((sum, c) => sum + c.weight, 0)

    const categories: LenderRiskCategoryScore[] = rawCatResults
      .map((c) => ({
        ...c,
        effectiveSharePct:
          c.score !== null && c.weight > 0 && scoredCatWeightSum > 0
            ? Number((normalizedLayerWeight * (c.weight / scoredCatWeightSum) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.name.localeCompare(b.name))

    const areaScore =
      scoredCatWeightSum > 0
        ? clamp(
            categories
              .filter((c) => c.score !== null && c.weight > 0)
              .reduce((sum, c) => sum + c.weight * (c.score ?? 0), 0) / scoredCatWeightSum,
          )
        : 3.0

    reportLayers.push({
      id: layer.id,
      name: layer.name,
      weight: Math.max(0, layer.weight),
      score: areaScore,
    })

    return {
      id: layer.id,
      layerName: layer.name,
      name: titleCase(layer.name),
      weight: Math.max(0, layer.weight),
      score: areaScore,
      categories,
    }
  })

  const activeLayerSum = areas.reduce((sum, a) => sum + a.weight, 0)
  const overall =
    activeLayerSum > 0
      ? clamp(areas.reduce((sum, a) => sum + a.weight * a.score, 0) / activeLayerSum)
      : clamp(areas.reduce((sum, a) => sum + a.score, 0) / Math.max(1, areas.length))

  return {
    overall,
    areas,
    report: {
      overall,
      layers: reportLayers,
      categories: reportCategories,
      datapoints: reportDatapoints,
    },
  }
}

export function overallScoreFor(
  id: string,
  profile: LenderScoringProfile = activeScoringProfile.value,
): number {
  return evaluateEntityMonth(id, 0, profile).overall
}

function buildSnapshot(
  monthIndex: number,
  evaluated: EvaluatedMonth,
  prevEvaluated: EvaluatedMonth | null,
): LenderRiskSnapshot {
  const areas: LenderRiskArea[] = evaluated.areas.map((area) => {
    const prevArea = prevEvaluated?.areas.find((p) => p.id === area.id)
    return {
      id: area.id,
      name: area.name,
      weight: area.weight,
      score: area.score,
      delta: prevArea ? roundScore(area.score - prevArea.score) : 0,
      categories: area.categories,
    }
  })

  const signals = (pick: 'best' | 'worst'): LenderRiskSignal[] => {
    const weightedAreas = areas.filter((a) => a.weight > 0)
    const pool = weightedAreas.length > 0 ? weightedAreas : areas
    const ordered = [...pool].sort((a, b) =>
      pick === 'best' ? b.score - a.score : a.score - b.score,
    )
    const source = pick === 'best' ? ordered : ordered.filter((a) => a.score < 3.4)
    return source.slice(0, 2).map((a) => {
      const scoredCats = a.categories.filter((c) => c.score !== null && c.weight > 0)
      const sortedCats = [...scoredCats].sort((x, y) => (x.score ?? 0) - (y.score ?? 0))
      const pickedCat =
        sortedCats.length > 0
          ? pick === 'best'
            ? sortedCats[sortedCats.length - 1]
            : sortedCats[0]
          : null
      return {
        area: a.name,
        label: pickedCat ? pickedCat.name : 'No active indicators in area',
        score: pickedCat?.score ?? a.score,
        signal: pick === 'best' ? 'Strongest signal' : 'Weakest signal',
      }
    })
  }

  return {
    monthLabel: MONTHS[monthIndex],
    score: evaluated.overall,
    deltaVsPrev: prevEvaluated === null ? 0 : roundScore(evaluated.overall - prevEvaluated.overall),
    verdict: VERDICTS[scoreBandIndex(evaluated.overall)],
    areas,
    strengths: signals('best'),
    watchOuts: signals('worst'),
    report: evaluated.report,
  }
}

const COUNTERPARTY_POOL = [
  'PT Sinar Mas Distribusi',
  'PT Indo Retail Prima',
  'CV Nusantara Logistik',
  'PT Global Pangan Utama',
  'PT Mega Teknik Abadi',
  'PT Bumi Sejahtera Niaga',
  'PT Cahaya Mandiri Sentosa',
]

export function riskProfileFor(
  id: string,
  profile: LenderScoringProfile = activeScoringProfile.value,
): LenderRiskProfile {
  const h = hash(id)
  const m0 = evaluateEntityMonth(id, 0, profile)
  const m1 = evaluateEntityMonth(id, 1, profile)
  const m2 = evaluateEntityMonth(id, 2, profile)

  const history = [
    buildSnapshot(0, m0, m1),
    buildSnapshot(1, m1, m2),
    buildSnapshot(2, m2, null),
  ]

  const topCounterparties = Array.from({ length: 5 }, (_, i) => {
    const name = COUNTERPARTY_POOL[(h + i * 3) % COUNTERPARTY_POOL.length]
    return {
      rank: i + 1,
      name,
      taxInvoices: 48 - i * 7 + (h % 5),
      dppSharePct: Math.max(4, 38 - i * 7 - (h % 3)),
      score: overallScoreFor(`${id}:${name}`, profile),
    }
  })

  return { current: history[0], history, topCounterparties }
}

/** Counterparty consent state the lender requested in this session; everything else starts from the seed. */
const counterpartyOverrides = ref<Record<string, 'requested' | 'shared'>>({})

export function counterpartyRiskFor(
  leadId: string,
  counterpartyName: string,
  profile: LenderScoringProfile = activeScoringProfile.value,
): CounterpartyRisk {
  const key = `${leadId}:${counterpartyName}`
  const seededShared = hash(key) % 3 === 0
  const status = counterpartyOverrides.value[key] ?? (seededShared ? 'shared' : 'unshared')
  if (status !== 'shared') return { status }
  const score = overallScoreFor(key, profile)
  const band = scoreBandIndex(score)
  return {
    status,
    score,
    paymentNote:
      band >= 3
        ? 'Pays invoices on time with stable terms.'
        : band === 2
          ? 'Mostly on time, with occasional late payments.'
          : 'Frequent late payments. Consider tighter terms.',
  }
}

export function requestCounterpartyScore(leadId: string, counterpartyName: string): boolean {
  const key = `${leadId}:${counterpartyName}`
  if (counterpartyRiskFor(leadId, counterpartyName).status !== 'unshared') return false
  counterpartyOverrides.value = { ...counterpartyOverrides.value, [key]: 'requested' }
  return true
}

/** Prototype helper so reviewers can see the unlocked state without a real counterparty. */
export function approveCounterpartyScoreDemo(leadId: string, counterpartyName: string): boolean {
  const key = `${leadId}:${counterpartyName}`
  if (counterpartyRiskFor(leadId, counterpartyName).status !== 'requested') return false
  counterpartyOverrides.value = { ...counterpartyOverrides.value, [key]: 'shared' }
  return true
}

export function loanRiskFor(
  loanId: string,
  profile: LenderScoringProfile = activeScoringProfile.value,
): LoanRiskTracking {
  const h = hash(loanId)
  const currentScore = overallScoreFor(loanId, profile)
  const baselineMonth = evaluateEntityMonth(loanId, 2, profile).overall
  const driftOffset = roundScore((((h >> 5) % 9) - 3) / 10)
  const scoreAtDisbursement = clamp((baselineMonth + currentScore) / 2 + driftOffset)
  const deltaSinceDisbursement = roundScore(currentScore - scoreAtDisbursement)

  const maxDrop = profile.watchlist.maxDropSinceDisbursement
  const minHealthy = profile.watchlist.maxHealthyScore
  const fell = deltaSinceDisbursement <= maxDrop
  const low = currentScore < minHealthy

  return {
    scoreAtDisbursement,
    currentScore,
    deltaSinceDisbursement,
    watchlist: fell || low,
    watchlistReason: fell
      ? `Score fell ${formatScore(Math.abs(deltaSinceDisbursement))} since disbursement (limit ${formatScore(Math.abs(maxDrop))})`
      : low
        ? `Below minimum healthy threshold (${formatScore(minHealthy)}) in ${bandLabel(currentScore)} band`
        : undefined,
  }
}
