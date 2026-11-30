import { computed, ref } from 'vue'
import { areaNames, riskPulseReport, roundScore, type RiskPulseIndicator } from '@/lib/risk-pulse'
import type {
  LenderRiskCategoryConfig,
  LenderRiskDatapointConfig,
  LenderRiskLayerConfig,
  LenderScoringProfile,
  RiskBooleanScores,
  RiskCriteriaDirection,
  RiskCriteriaUnit,
  RiskMiddleThresholds,
  RiskNumericThresholds,
} from './types'

const STORAGE_KEY = 'credor-lender-risk-pulse-v3'

const SOURCE_TABLE_BY_LAYER: Record<string, string> = {
  PORTFOLIO: 'mart_risk_pulse_entity_portfolio',
  'VALUE CHAIN': 'mart_risk_pulse_entity_value_chain',
  'TRADE NETWORK': 'mart_risk_pulse_entity_network',
  BORROWER: 'mart_risk_pulse_entity_borrower',
  TRANSACTION: 'mart_risk_pulse_entity_transaction',
}

// Mirrors src/lib/risk-pulse/index.ts & public/reports/risk-pulse-report-demo.html value formatting rules
const percentPattern = /\bshare\b|\brate\b|utilisation|\bover\b|continuity/i
const indexPattern = /index|hhi|entropy|risk mass/i
const moneyPattern = /\bvalue\b|\bsales\b|\bpurchases?\b|\bamount\b/i
const countNamePattern =
  /rejections|categories bought|items bought|customers with their own record|invoices per supplier|\bsuppliers$/i

function inferDirection(indicator: RiskPulseIndicator): RiskCriteriaDirection {
  if (indicator.kind === 'boolean') return 'boolean'
  if (indicator.kind === 'category') return 'category'
  if (indicator.whatIsGood.startsWith('Best in the middle')) return 'middle'
  if (indicator.whatIsGood === 'Lower is better') return 'lower'
  return 'higher'
}

function inferUnit(indicator: RiskPulseIndicator): RiskCriteriaUnit {
  if (indicator.kind !== 'numeric') return 'none'
  const text = `${indicator.name} ${indicator.definition}`
  if (moneyPattern.test(indicator.name) && /sales,\s*12|purchases,\s*12/i.test(indicator.name)) {
    return 'idr'
  }
  if (/^months (since|from)/i.test(indicator.definition)) return 'months'
  if (/\bdays\b/i.test(indicator.name) || /\bmedian days\b|\bdays from\b|\bdays paid\b|\blag\b|\bpayment term\b/i.test(text)) {
    if (!percentPattern.test(text)) return 'days'
  }
  if (countNamePattern.test(indicator.name)) return 'count'
  if (percentPattern.test(text) && !indexPattern.test(text)) return 'percent'
  if (
    indicator.value !== null &&
    Number.isInteger(Number(indicator.value)) &&
    !indicator.value.includes('.') &&
    Number(indicator.value) > 1
  ) {
    return 'count'
  }
  return 'ratio'
}

function defaultThresholdsFor(
  indicator: RiskPulseIndicator,
  direction: RiskCriteriaDirection,
  unit: RiskCriteriaUnit,
): {
  numericThresholds?: RiskNumericThresholds
  middleThresholds?: RiskMiddleThresholds
  booleanScores?: RiskBooleanScores
  categoryScores?: Record<string, number>
} {
  if (direction === 'boolean') {
    const lowerRiskWhenFalse =
      /circular|fictitious|shares a contact|does not fit|overpaid|recurring service|small-business final|sells more units/i.test(
        indicator.name,
      )
    return {
      booleanScores: lowerRiskWhenFalse
        ? { trueScore: 2, falseScore: 5 }
        : { trueScore: 5, falseScore: 1 },
    }
  }

  if (direction === 'category') {
    if (/taxpayer status/i.test(indicator.name)) {
      return { categoryScores: { ACTIVE: 5, NE: 2, DE: 1, NOT_VALID: 1 } }
    }
    if (/vat status/i.test(indicator.name)) {
      return { categoryScores: { pkp: 5, 'vat collector': 5, 'non-pkp': 2 } }
    }
    if (/size class/i.test(indicator.name)) {
      return { categoryScores: { large: 5, medium: 4, small: 3, micro: 2 } }
    }
    if (/late payment level/i.test(indicator.name)) {
      return { categoryScores: { ON_TIME: 5, LATE: 3, VERY_LATE: 1 } }
    }
    return {
      categoryScores: {
        'Originator/Producer': 5,
        'Large Distributor/Wholesaler': 4,
        'Service Provider': 3,
        Retailer: 3,
      },
    }
  }

  if (direction === 'middle') {
    if (unit === 'percent') {
      return { middleThresholds: { min5: 20, max5: 60, min3: 8, max3: 80 } }
    }
    if (unit === 'count') {
      return { middleThresholds: { min5: 12, max5: 60, min3: 5, max3: 120 } }
    }
    return { middleThresholds: { min5: 0.3, max5: 0.7, min3: 0.15, max3: 0.85 } }
  }

  if (direction === 'higher') {
    switch (unit) {
      case 'percent':
        return { numericThresholds: { t5: 85, t4: 70, t3: 50, t2: 30 } }
      case 'days':
        return { numericThresholds: { t5: 730, t4: 365, t3: 180, t2: 90 } }
      case 'months':
        return { numericThresholds: { t5: 60, t4: 36, t3: 18, t2: 9 } }
      case 'idr':
        // Stored in millions IDR (Rp juta): 25,000 = Rp 25.0 miliar
        return { numericThresholds: { t5: 25000, t4: 10000, t3: 3000, t2: 1000 } }
      case 'count':
        return { numericThresholds: { t5: 10, t4: 6, t3: 4, t2: 2 } }
      default:
        return { numericThresholds: { t5: 0.75, t4: 0.55, t3: 0.35, t2: 0.15 } }
    }
  }

  // direction === 'lower'
  switch (unit) {
    case 'percent':
      return { numericThresholds: { t5: 5, t4: 15, t3: 35, t2: 60 } }
    case 'days':
      return { numericThresholds: { t5: 0, t4: 7, t3: 21, t2: 45 } }
    case 'months':
      return { numericThresholds: { t5: 0, t4: 1, t3: 2, t2: 4 } }
    case 'count':
      return { numericThresholds: { t5: 0, t4: 1, t3: 3, t2: 6 } }
    default:
      return { numericThresholds: { t5: 0.15, t4: 0.35, t3: 0.65, t2: 1.1 } }
  }
}

/**
 * Exact 106 datapoints from src/lib/risk-pulse/preview.json (identical to the embedded
 * dataset inside public/reports/risk-pulse-report-demo.html linked on the Risk Pulse page).
 */
function buildBaseDatapoints(): LenderRiskDatapointConfig[] {
  const layerIdByName = Object.fromEntries(
    riskPulseReport.layers.map((layer) => [layer.name, layer.id]),
  )

  return riskPulseReport.datapoints.map((dp) => {
    const direction = inferDirection(dp)
    const unit = inferUnit(dp)
    const defaults = defaultThresholdsFor(dp, direction, unit)
    return {
      id: dp.id,
      code: dp.id,
      layerId: layerIdByName[dp.layerName] ?? 'portfolio',
      layerName: dp.layerName,
      categoryName: dp.categoryName,
      name: dp.name,
      definition: dp.definition,
      whatIsGood: dp.whatIsGood,
      kind: dp.kind,
      direction,
      unit,
      active: true,
      weight: Number(dp.weight.toFixed(6)),
      sourceTable: SOURCE_TABLE_BY_LAYER[dp.layerName] ?? 'mart_risk_pulse_entity',
      missingPolicy: dp.value === null && dp.score !== null ? 'default-3' : 'exclude',
      ...defaults,
    }
  })
}

/** Exact 24 categories from src/lib/risk-pulse/preview.json / risk-pulse-report-demo.html. */
function buildBaseCategories(): LenderRiskCategoryConfig[] {
  return riskPulseReport.categories.map((cat) => ({
    id: cat.id,
    layerName: cat.layerName,
    name: cat.name,
    weight: Number(cat.weight.toFixed(6)),
  }))
}

/** Exact 5 layers from src/lib/risk-pulse/preview.json / risk-pulse-report-demo.html. */
function buildBaseLayers(): LenderRiskLayerConfig[] {
  return riskPulseReport.layers.map((layer) => ({
    id: layer.id,
    name: layer.name,
    label: areaNames[layer.id] ?? layer.name,
    weight: layer.weight,
  }))
}

export function cloneScoringProfile(profile: LenderScoringProfile): LenderScoringProfile {
  return JSON.parse(JSON.stringify(profile)) as LenderScoringProfile
}

export function createBuiltinProfiles(): LenderScoringProfile[] {
  const baseLayers = buildBaseLayers()
  const baseCategories = buildBaseCategories()
  const baseDatapoints = buildBaseDatapoints()

  const defaultProfile: LenderScoringProfile = {
    id: 'default',
    name: 'Default profile',
    description:
      'Default RiskPulse scoring profile.',
    isPreset: true,
    updatedAt: '2026-11-20T09:00:00+07:00',
    layers: baseLayers,
    categories: baseCategories,
    datapoints: baseDatapoints,
    watchlist: {
      maxHealthyScore: 2.6,
      maxDropSinceDisbursement: -0.4,
    },
  }

  const conservativeProfile = cloneScoringProfile(defaultProfile)
  conservativeProfile.id = 'conservative-tax'
  conservativeProfile.name = 'Conservative Credit & Tax'
  conservativeProfile.description =
    'Prioritizes Portfolio tax discipline and Borrower legal scale (60% combined weight) with stricter on-time tax and revenue thresholds.'
  conservativeProfile.updatedAt = '2026-11-24T15:30:00+07:00'
  conservativeProfile.layers = conservativeProfile.layers.map((layer) => {
    const weights: Record<string, number> = {
      portfolio: 0.35,
      borrower: 0.25,
      transaction: 0.2,
      'trade-network': 0.12,
      'value-chain': 0.08,
    }
    return { ...layer, weight: weights[layer.id] ?? layer.weight }
  })
  conservativeProfile.categories = conservativeProfile.categories.map((cat) => {
    if (cat.name === 'Tax payment discipline') return { ...cat, weight: 0.45 }
    if (cat.name === 'Tax filing and withholding compliance') return { ...cat, weight: 0.35 }
    if (cat.name === 'Scale') return { ...cat, weight: 0.5 }
    return cat
  })
  conservativeProfile.datapoints = conservativeProfile.datapoints.map((dp) => {
    if (dp.id === 'PF-TP-01' && dp.numericThresholds) {
      return { ...dp, weight: 0.35, numericThresholds: { t5: 96, t4: 88, t3: 75, t2: 60 } }
    }
    if (dp.id === 'PF-TP-02' && dp.numericThresholds) {
      return { ...dp, weight: 0.35, numericThresholds: { t5: 0, t4: 2, t3: 7, t2: 14 } }
    }
    if (dp.id === 'BR-SC-01' && dp.numericThresholds) {
      return { ...dp, weight: 0.4, numericThresholds: { t5: 60000, t4: 25000, t3: 10000, t2: 3000 } }
    }
    return dp
  })
  conservativeProfile.watchlist = {
    maxHealthyScore: 3.0,
    maxDropSinceDisbursement: -0.3,
  }

  const supplyChainProfile = cloneScoringProfile(defaultProfile)
  supplyChainProfile.id = 'invoice-velocity'
  supplyChainProfile.name = 'Supply Chain & Invoice Focus'
  supplyChainProfile.description =
    'Weights Transaction invoice quality and Trade Network counterparty strength at 65% for short-tenor AR/AP invoice financing.'
  supplyChainProfile.updatedAt = '2026-11-25T10:15:00+07:00'
  supplyChainProfile.layers = supplyChainProfile.layers.map((layer) => {
    const weights: Record<string, number> = {
      transaction: 0.35,
      'trade-network': 0.3,
      portfolio: 0.15,
      'value-chain': 0.1,
      borrower: 0.1,
    }
    return { ...layer, weight: weights[layer.id] ?? layer.weight }
  })
  supplyChainProfile.categories = supplyChainProfile.categories.map((cat) => {
    if (cat.name === 'Counterparty quality') return { ...cat, weight: 0.35 }
    if (cat.name === 'Invoice quality and dilution') return { ...cat, weight: 0.35 }
    if (cat.name === 'Scale') return { ...cat, weight: 0.08 }
    return cat
  })
  supplyChainProfile.datapoints = supplyChainProfile.datapoints.map((dp) => {
    if (dp.id === 'BR-SC-01' && dp.numericThresholds) {
      return { ...dp, numericThresholds: { t5: 10000, t4: 4000, t3: 1500, t2: 500 } }
    }
    if (dp.id === 'TN-CQ-06' && dp.numericThresholds) {
      return { ...dp, weight: 0.3, numericThresholds: { t5: 75, t4: 55, t3: 35, t2: 15 } }
    }
    return dp
  })
  supplyChainProfile.watchlist = {
    maxHealthyScore: 2.5,
    maxDropSinceDisbursement: -0.4,
  }

  return [defaultProfile, conservativeProfile, supplyChainProfile]
}

function hashText(value: string): number {
  let h = 7
  for (const ch of value) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h
}

export interface SyntheticIndicatorObservation {
  numericValue: number | null
  booleanValue: boolean | null
  categoryValue: string | null
  /** Raw string in preview.json / risk-pulse-report-demo.html format (0..1 shares, raw IDR, etc.). */
  rawReportValue: string | null
  displayValue: string
}

function toRawReportString(clean: number, unit: RiskCriteriaUnit): string {
  if (unit === 'percent') {
    return String(Number(Math.min(1, Math.max(0, clean / 100)).toFixed(4)))
  }
  if (unit === 'idr') {
    return String(Math.round(clean * 1e6))
  }
  if (unit === 'count' || unit === 'days' || unit === 'months') {
    return String(Math.round(clean))
  }
  return String(Number(clean.toFixed(4)))
}

/**
 * Generates a realistic, deterministic raw value for any entity + month + datapoint,
 * with distinct layer-level strengths/weaknesses per entity so changing layer weights,
 * category weights, active flags, or 1-5 criteria produces authentic score shifts.
 */
export function observeDatapointForEntity(
  entityId: string,
  dp: LenderRiskDatapointConfig,
  monthIndex = 0,
): SyntheticIndicatorObservation {
  const entityHash = hashText(entityId)
  const layerIndex = Math.max(
    0,
    ['PORTFOLIO', 'VALUE CHAIN', 'TRADE NETWORK', 'BORROWER', 'TRANSACTION'].indexOf(dp.layerName),
  )
  const baseQuality = 0.28 + (entityHash % 58) / 100
  const layerTilt = (((entityHash >>> ((layerIndex + 1) * 3)) % 9) - 4) * 0.055
  const dpNoise = ((hashText(`${entityId}:${dp.id}`) % 11) - 5) * 0.025
  const monthDrift =
    monthIndex === 0
      ? 0
      : ((hashText(`${entityId}:${dp.id}:m${monthIndex}`) % 9) - 5) * 0.025 * monthIndex
  const q = Math.min(0.96, Math.max(0.08, baseQuality + layerTilt + dpNoise + monthDrift))

  // ~10% deterministic missing values to mirror unscored/default-scored indicators in preview.json
  if (hashText(`${dp.id}:${entityId}:null`) % 11 === 0) {
    return {
      numericValue: null,
      booleanValue: null,
      categoryValue: null,
      rawReportValue: null,
      displayValue: 'No data',
    }
  }

  if (dp.direction === 'boolean') {
    const trueIsBetter = (dp.booleanScores?.trueScore ?? 5) >= (dp.booleanScores?.falseScore ?? 1)
    const flag = trueIsBetter ? q >= 0.36 : q < 0.28
    return {
      numericValue: null,
      booleanValue: flag,
      categoryValue: null,
      rawReportValue: flag ? 'true' : 'false',
      displayValue: flag ? 'Yes' : 'No',
    }
  }

  if (dp.direction === 'category') {
    const entries = Object.entries(dp.categoryScores ?? { Standard: 3 }).sort((a, b) => b[1] - a[1])
    if (entries.length === 0) {
      return {
        numericValue: null,
        booleanValue: null,
        categoryValue: 'Standard',
        rawReportValue: 'Standard',
        displayValue: 'Standard',
      }
    }
    const pickIdx = Math.min(entries.length - 1, Math.floor((1 - q) * entries.length))
    const chosen = entries[pickIdx][0]
    return {
      numericValue: null,
      booleanValue: null,
      categoryValue: chosen,
      rawReportValue: chosen,
      displayValue: chosen,
    }
  }

  if (dp.direction === 'middle' && dp.middleThresholds) {
    const { min5, max5, max3 } = dp.middleThresholds
    const mid = (min5 + max5) / 2
    const span = Math.max(1, max3 - mid)
    const deviation = (1 - q) * span * (entityHash % 2 === 0 ? 1.15 : -0.85)
    const raw = Math.max(0, Number((mid + deviation).toFixed(dp.unit === 'count' ? 0 : 2)))
    return {
      numericValue: raw,
      booleanValue: null,
      categoryValue: null,
      rawReportValue: toRawReportString(raw, dp.unit),
      displayValue: formatUnitValue(raw, dp.unit),
    }
  }

  if (dp.direction === 'higher' && dp.numericThresholds) {
    const { t5, t4, t3, t2 } = dp.numericThresholds
    const floor = Math.max(0, t2 * 0.35)
    const ceiling = dp.unit === 'percent' ? Math.min(100, t5 * 1.12) : t5 * 1.35
    let raw: number
    if (q >= 0.8) raw = t5 + ((q - 0.8) / 0.2) * (ceiling - t5)
    else if (q >= 0.6) raw = t4 + ((q - 0.6) / 0.2) * (t5 - t4)
    else if (q >= 0.4) raw = t3 + ((q - 0.4) / 0.2) * (t4 - t3)
    else if (q >= 0.2) raw = t2 + ((q - 0.2) / 0.2) * (t3 - t2)
    else raw = floor + (q / 0.2) * (t2 - floor)

    const clean =
      dp.unit === 'count' || dp.unit === 'days' || dp.unit === 'months' || dp.unit === 'idr'
        ? Math.round(raw)
        : Number(raw.toFixed(2))
    return {
      numericValue: clean,
      booleanValue: null,
      categoryValue: null,
      rawReportValue: toRawReportString(clean, dp.unit),
      displayValue: formatUnitValue(clean, dp.unit),
    }
  }

  // direction === 'lower'
  const { t5 = 0.1, t4 = 0.3, t3 = 0.6, t2 = 1.0 } = dp.numericThresholds ?? {}
  const worst =
    dp.unit === 'percent' ? Math.min(100, Math.max(t2 * 1.5, t2 + 20)) : Math.max(t2 * 1.7, t2 + 4)
  let raw: number
  if (q >= 0.8) raw = Math.max(0, t5 * (1 - (q - 0.8) / 0.2))
  else if (q >= 0.6) raw = t5 + ((0.8 - q) / 0.2) * (t4 - t5)
  else if (q >= 0.4) raw = t4 + ((0.6 - q) / 0.2) * (t3 - t4)
  else if (q >= 0.2) raw = t3 + ((0.4 - q) / 0.2) * (t2 - t3)
  else raw = t2 + ((0.2 - q) / 0.2) * (worst - t2)

  const clean =
    dp.unit === 'count' || dp.unit === 'days' || dp.unit === 'months' || dp.unit === 'idr'
      ? Math.round(raw)
      : Number(raw.toFixed(2))
  return {
    numericValue: clean,
    booleanValue: null,
    categoryValue: null,
    rawReportValue: toRawReportString(clean, dp.unit),
    displayValue: formatUnitValue(clean, dp.unit),
  }
}

export function formatUnitValue(value: number, unit: RiskCriteriaUnit): string {
  switch (unit) {
    case 'percent':
      return `${Number(value.toFixed(1))}%`
    case 'days':
      return `${Math.round(value)}d`
    case 'months':
      return `${Math.round(value)} mo`
    case 'idr':
      if (value >= 1000) return `Rp ${(value / 1000).toFixed(1)} miliar`
      return `Rp ${Math.round(value).toLocaleString('id-ID')} juta`
    case 'count':
      return `${Math.round(value)}`
    default:
      return `${Number(value.toFixed(2))}`
  }
}

export function unitSuffixLabel(unit: RiskCriteriaUnit): string {
  switch (unit) {
    case 'percent':
      return '%'
    case 'days':
      return 'days'
    case 'months':
      return 'months'
    case 'idr':
      return 'Rp juta'
    case 'count':
      return 'count'
    case 'ratio':
      return 'ratio'
    default:
      return ''
  }
}

export function evaluateDatapointObservation(
  dp: LenderRiskDatapointConfig,
  obs: SyntheticIndicatorObservation,
): number | null {
  if (!dp.active || dp.weight <= 0) return null

  const isMissing =
    obs.numericValue === null && obs.booleanValue === null && obs.categoryValue === null
  if (isMissing) {
    if (dp.missingPolicy === 'default-3') return 3
    if (dp.missingPolicy === 'default-2') return 2
    if (dp.missingPolicy === 'default-1') return 1
    return null
  }

  if (dp.direction === 'boolean' && obs.booleanValue !== null) {
    const scores = dp.booleanScores ?? { trueScore: 5, falseScore: 1 }
    return obs.booleanValue ? scores.trueScore : scores.falseScore
  }

  if (dp.direction === 'category' && obs.categoryValue !== null) {
    return dp.categoryScores?.[obs.categoryValue] ?? 3
  }

  const val = obs.numericValue
  if (val === null) return null

  if (dp.direction === 'middle' && dp.middleThresholds) {
    const { min5, max5, min3, max3 } = dp.middleThresholds
    if (val >= min5 && val <= max5) return 5
    if (val >= min3 && val <= max3) return 3
    return 1.5
  }

  if (dp.direction === 'higher' && dp.numericThresholds) {
    const { t5, t4, t3, t2 } = dp.numericThresholds
    if (val >= t5) return 5
    if (val >= t4) return 4
    if (val >= t3) return 3
    if (val >= t2) return 2
    return 1
  }

  if (dp.direction === 'lower' && dp.numericThresholds) {
    const { t5, t4, t3, t2 } = dp.numericThresholds
    if (val <= t5) return 5
    if (val <= t4) return 4
    if (val <= t3) return 3
    if (val <= t2) return 2
    return 1
  }

  return 3
}

export function describeCriteriaSummary(dp: LenderRiskDatapointConfig): string {
  if (dp.direction === 'boolean' && dp.booleanScores) {
    return `Yes -> ${dp.booleanScores.trueScore}.0 · No -> ${dp.booleanScores.falseScore}.0`
  }
  if (dp.direction === 'category' && dp.categoryScores) {
    const top = Object.entries(dp.categoryScores)
      .slice(0, 2)
      .map(([k, v]) => `${k}: ${v}.0`)
      .join(' · ')
    return top || 'Mapped by category'
  }
  if (dp.direction === 'middle' && dp.middleThresholds) {
    return `Score 5 in ${formatUnitValue(dp.middleThresholds.min5, dp.unit)} to ${formatUnitValue(dp.middleThresholds.max5, dp.unit)}`
  }
  if (dp.direction === 'higher' && dp.numericThresholds) {
    return `5 >= ${formatUnitValue(dp.numericThresholds.t5, dp.unit)} · 3 >= ${formatUnitValue(dp.numericThresholds.t3, dp.unit)}`
  }
  if (dp.direction === 'lower' && dp.numericThresholds) {
    return `5 <= ${formatUnitValue(dp.numericThresholds.t5, dp.unit)} · 3 <= ${formatUnitValue(dp.numericThresholds.t3, dp.unit)}`
  }
  return dp.whatIsGood
}

interface StoredRiskPulseState {
  activeProfileId: string
  profiles: LenderScoringProfile[]
}

function loadInitialState(): StoredRiskPulseState {
  const builtins = createBuiltinProfiles()
  if (typeof window === 'undefined') {
    return { activeProfileId: builtins[0].id, profiles: builtins }
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { activeProfileId: builtins[0].id, profiles: builtins }
    const parsed = JSON.parse(raw) as Partial<StoredRiskPulseState>
    if (Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
      const activeId =
        parsed.profiles.some((p) => p.id === parsed.activeProfileId) && parsed.activeProfileId
          ? parsed.activeProfileId
          : parsed.profiles[0].id
      return { activeProfileId: activeId, profiles: parsed.profiles }
    }
  } catch {
    // Ignore storage read errors in restricted environments
  }
  return { activeProfileId: builtins[0].id, profiles: builtins }
}

function persistState(activeProfileId: string, profiles: LenderScoringProfile[]) {
  if (typeof window === 'undefined') return
  try {
    const payload: StoredRiskPulseState = { activeProfileId, profiles }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // Ignore storage write errors
  }
}

const initialState = loadInitialState()
const profilesState = ref<LenderScoringProfile[]>(initialState.profiles)
const activeProfileIdState = ref<string>(initialState.activeProfileId)

export const activeScoringProfile = computed<LenderScoringProfile>(
  () =>
    profilesState.value.find((item) => item.id === activeProfileIdState.value) ??
    profilesState.value[0],
)

// Draft profile edited inside Lender Settings before applying
const draftProfileState = ref<LenderScoringProfile>(cloneScoringProfile(activeScoringProfile.value))
const isDraftDirtyState = ref(false)

function markDirty() {
  isDraftDirtyState.value = true
}

export function selectScoringProfile(profileId: string): LenderScoringProfile | null {
  const target = profilesState.value.find((item) => item.id === profileId)
  if (!target) return null
  activeProfileIdState.value = target.id
  draftProfileState.value = cloneScoringProfile(target)
  isDraftDirtyState.value = false
  persistState(activeProfileIdState.value, profilesState.value)
  return target
}

export function saveDraftScoringProfile(): LenderScoringProfile {
  const updated = cloneScoringProfile(draftProfileState.value)
  updated.updatedAt = new Date().toISOString()

  const idx = profilesState.value.findIndex((item) => item.id === updated.id)
  if (idx >= 0) {
    const next = [...profilesState.value]
    next[idx] = updated
    profilesState.value = next
  } else {
    profilesState.value = [...profilesState.value, updated]
  }
  activeProfileIdState.value = updated.id
  draftProfileState.value = cloneScoringProfile(updated)
  isDraftDirtyState.value = false
  persistState(activeProfileIdState.value, profilesState.value)
  return updated
}

export function discardDraftScoringProfile() {
  draftProfileState.value = cloneScoringProfile(activeScoringProfile.value)
  isDraftDirtyState.value = false
}

export function resetCurrentProfileToDefault(): LenderScoringProfile {
  const builtins = createBuiltinProfiles()
  const matchingBuiltin = builtins.find((item) => item.id === draftProfileState.value.id) ?? builtins[0]
  const restored = cloneScoringProfile(matchingBuiltin)
  if (!draftProfileState.value.isPreset) {
    restored.id = draftProfileState.value.id
    restored.name = draftProfileState.value.name
    restored.description = draftProfileState.value.description
    restored.isPreset = false
  }
  restored.updatedAt = new Date().toISOString()

  const idx = profilesState.value.findIndex((item) => item.id === restored.id)
  if (idx >= 0) {
    const next = [...profilesState.value]
    next[idx] = restored
    profilesState.value = next
  }
  activeProfileIdState.value = restored.id
  draftProfileState.value = cloneScoringProfile(restored)
  isDraftDirtyState.value = false
  persistState(activeProfileIdState.value, profilesState.value)
  return restored
}

export function createCustomScoringProfile(
  name: string,
  description: string,
  baseProfileId?: string,
): LenderScoringProfile {
  const source =
    profilesState.value.find((item) => item.id === baseProfileId) ?? activeScoringProfile.value
  const copy = cloneScoringProfile(source)
  const slug =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'custom-profile'
  copy.id = `${slug}-${Date.now().toString(36).slice(-4)}`
  copy.name = name.trim() || 'Custom Lender Profile'
  copy.description =
    description.trim() || 'Custom underwriting weights and indicator thresholds for our credit policy.'
  copy.isPreset = false
  copy.updatedAt = new Date().toISOString()

  profilesState.value = [...profilesState.value, copy]
  activeProfileIdState.value = copy.id
  draftProfileState.value = cloneScoringProfile(copy)
  isDraftDirtyState.value = false
  persistState(activeProfileIdState.value, profilesState.value)
  return copy
}

export function normalizeDraftLayerWeights() {
  const total = draftProfileState.value.layers.reduce((sum, l) => sum + Math.max(0, l.weight), 0)
  if (total <= 0) {
    const equal = Number((1 / draftProfileState.value.layers.length).toFixed(2))
    draftProfileState.value.layers.forEach((layer) => {
      layer.weight = equal
    })
  } else {
    let running = 0
    draftProfileState.value.layers.forEach((layer, index) => {
      if (index === draftProfileState.value.layers.length - 1) {
        layer.weight = Math.max(0, Number((1 - running).toFixed(2)))
      } else {
        const w = Number((Math.max(0, layer.weight) / total).toFixed(2))
        layer.weight = w
        running += w
      }
    })
  }
  markDirty()
}

export function equalizeDraftCategoryWeights(layerName: string) {
  const targets = draftProfileState.value.categories.filter((cat) => cat.layerName === layerName)
  if (targets.length === 0) return
  const base = Number((1 / targets.length).toFixed(6))
  let running = 0
  targets.forEach((cat, idx) => {
    if (idx === targets.length - 1) {
      cat.weight = Math.max(0, Number((1 - running).toFixed(6)))
    } else {
      cat.weight = base
      running += base
    }
  })
  markDirty()
}

export function addDraftLayer(layerName: string, weight = 0.2): LenderRiskLayerConfig | null {
  const trimmed = layerName.trim().toUpperCase()
  if (!trimmed) return null
  const exists = draftProfileState.value.layers.some((l) => l.name.toUpperCase() === trimmed)
  if (exists) return null
  const id = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const created: LenderRiskLayerConfig = {
    id,
    name: trimmed,
    label: trimmed,
    weight: Math.max(0, Math.min(1, Number(weight) || 0.2)),
  }
  draftProfileState.value.layers.push(created)
  markDirty()
  return created
}

export function addDraftCategory(layerName: string, categoryName: string): LenderRiskCategoryConfig | null {
  const trimmed = categoryName.trim()
  if (!trimmed) return null
  const exists = draftProfileState.value.categories.some(
    (cat) => cat.layerName === layerName && cat.name.toLowerCase() === trimmed.toLowerCase(),
  )
  if (exists) return null

  const slug = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const created: LenderRiskCategoryConfig = {
    id: `${layerName.toLowerCase().replace(/\s+/g, '-')}--${slug}-${Date.now().toString(36).slice(-3)}`,
    layerName,
    name: trimmed,
    weight: 0.1,
    isCustom: true,
  }
  draftProfileState.value.categories.push(created)
  markDirty()
  return created
}

export function removeDraftCategory(categoryId: string) {
  const target = draftProfileState.value.categories.find((cat) => cat.id === categoryId)
  if (!target) return
  if (target.isCustom) {
    draftProfileState.value.categories = draftProfileState.value.categories.filter(
      (cat) => cat.id !== categoryId,
    )
    draftProfileState.value.datapoints = draftProfileState.value.datapoints.filter(
      (dp) => !(dp.layerName === target.layerName && dp.categoryName === target.name),
    )
  } else {
    target.weight = 0
  }
  markDirty()
}

export interface NewCustomDatapointInput {
  layerName: string
  categoryName: string
  name: string
  definition: string
  direction: RiskCriteriaDirection
  unit: RiskCriteriaUnit
  weight: number
}

export function addDraftCustomDatapoint(input: NewCustomDatapointInput): LenderRiskDatapointConfig | null {
  const cleanName = input.name.trim()
  if (!cleanName) return null
  const layer =
    draftProfileState.value.layers.find((l) => l.name === input.layerName) ??
    draftProfileState.value.layers[0]
  const prefixMap: Record<string, string> = {
    PORTFOLIO: 'PF',
    'VALUE CHAIN': 'VC',
    'TRADE NETWORK': 'TN',
    BORROWER: 'BR',
    TRANSACTION: 'TX',
  }
  const customCount = draftProfileState.value.datapoints.filter((d) => d.isCustom).length + 1
  const code = `${prefixMap[layer.name] ?? 'CST'}-CST-${String(customCount).padStart(2, '0')}`
  const kind: 'numeric' | 'boolean' | 'category' =
    input.direction === 'boolean' ? 'boolean' : input.direction === 'category' ? 'category' : 'numeric'

  const whatIsGoodMap: Record<RiskCriteriaDirection, string> = {
    higher: 'Higher is better',
    lower: 'Lower is better',
    middle: 'Best in the middle (too low or too high is risky)',
    boolean: 'Yes/No',
    category: 'Depends on the value',
  }

  const fakeIndicator: RiskPulseIndicator = {
    id: code,
    layerName: layer.name,
    categoryName: input.categoryName,
    name: cleanName,
    value: '0.5',
    score: 4,
    weight: input.weight,
    definition:
      input.definition.trim() || 'Custom underwriting indicator defined by lender credit policy.',
    whatIsGood: whatIsGoodMap[input.direction],
    kind,
  }
  const defaults = defaultThresholdsFor(fakeIndicator, input.direction, input.unit)

  const created: LenderRiskDatapointConfig = {
    id: code,
    code,
    layerId: layer.id,
    layerName: layer.name,
    categoryName: input.categoryName,
    name: cleanName,
    definition: fakeIndicator.definition,
    whatIsGood: fakeIndicator.whatIsGood,
    kind,
    direction: input.direction,
    unit: input.direction === 'boolean' || input.direction === 'category' ? 'none' : input.unit,
    active: true,
    weight: Math.max(0, Number(input.weight.toFixed(4)) || 0.1),
    sourceTable: 'custom_lender_criteria',
    missingPolicy: 'exclude',
    isCustom: true,
    ...defaults,
  }

  draftProfileState.value.datapoints = [created, ...draftProfileState.value.datapoints]
  markDirty()
  return created
}

export function useLenderRiskPulseConfig() {
  const draftLayerWeightSum = computed(() =>
    roundWeight(
      draftProfileState.value.layers.reduce((sum, item) => sum + Math.max(0, item.weight), 0),
    ),
  )

  const isLayerWeightValid = computed(() => Math.abs(draftLayerWeightSum.value - 1) <= 0.011)

  return {
    profiles: profilesState,
    activeProfileId: activeProfileIdState,
    activeProfile: activeScoringProfile,
    draftProfile: draftProfileState,
    isDraftDirty: isDraftDirtyState,
    draftLayerWeightSum,
    isLayerWeightValid,
    markDirty,
    selectScoringProfile,
    saveDraftScoringProfile,
    discardDraftScoringProfile,
    resetCurrentProfileToDefault,
    createCustomScoringProfile,
    normalizeDraftLayerWeights,
    equalizeDraftCategoryWeights,
    addDraftLayer,
    addDraftCategory,
    removeDraftCategory,
    addDraftCustomDatapoint,
    roundScore,
  }
}

function roundWeight(val: number): number {
  return Math.round(val * 1000) / 1000
}
