import { ref } from 'vue'
import type { CompanyIdentity } from '@/components/credor/personalisation'
import { useSnackbar } from '@/composables/useSnackbar'
import {
  accessUntil,
  achillesDirectory,
  buildCompanyIdentity,
  formatAccessDate,
  initialPartnerScores,
  initialReceived,
  newConsentCode,
  nextStatus,
  normalizeNpwpPair,
  npwpDigits,
  type PartnerAccessEvent,
  type PartnerScore,
} from '@/components/credor/risk-pulse/partner-access'

export type PartnerLookup =
  | { kind: 'invalid' }
  | { kind: 'portfolio'; partner: PartnerScore; company: CompanyIdentity }
  | { kind: 'registered'; partner: Omit<PartnerScore, 'status' | 'lastTransaction'>; company: CompanyIdentity }
  | { kind: 'external'; npwp16: string; company: CompanyIdentity }

function buildConsentUrl(partnerId: string): string {
  return `${window.location.origin}${window.location.pathname}#/consent/${partnerId}`
}

function legacyCopy(text: string): boolean {
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  try {
    return document.execCommand('copy')
  } finally {
    textarea.remove()
  }
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
    return legacyCopy(text)
  } catch {
    return legacyCopy(text)
  }
}

function companyInitials(name: string): string {
  return (
    name
      .replace(/^(PT|CV|UD)\s+/i, '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0])
      .join('')
      .toUpperCase() || 'CO'
  )
}

export type PartnerSeedMode = 'empty' | 'populated'

function lockedPartnerScores(): PartnerScore[] {
  return initialPartnerScores().map(({ requestedOn: _r, accessUntil: _a, consentCode: _c, sentEmails: _s, ...partner }) => ({
    ...partner,
    status: 'locked',
  }))
}

// Module-level, like useSnackbar: the Risk Pulse chapter and the Partners page share one prototype state.
// Default starts at 0 shared (all locked) to reflect the real first-time user experience.
const partnerSeedMode = ref<PartnerSeedMode>('empty')
const partners = ref<PartnerScore[]>(lockedPartnerScores())
const received = ref(initialReceived())
const partnerOnboardingSeen = ref(false)

export function usePartnerAccess() {
  const { show } = useSnackbar()

  function setPartnerSeedMode(mode: PartnerSeedMode) {
    partnerSeedMode.value = mode
    partners.value = mode === 'populated' ? initialPartnerScores() : lockedPartnerScores()
    received.value = initialReceived()
    if (mode === 'empty') {
      partnerOnboardingSeen.value = false
    }
  }

  function markPartnerOnboardingSeen() {
    partnerOnboardingSeen.value = true
  }

  function update(id: string, event: PartnerAccessEvent | null, patch: Partial<PartnerScore> = {}) {
    const partner = partners.value.find((item) => item.id === id)
    if (!partner) return
    Object.assign(partner, patch)
    if (event) partner.status = nextStatus(partner.status, event)
    return partner
  }

  function ensurePending(id: string): PartnerScore | undefined {
    const partner = partners.value.find((item) => item.id === id)
    if (!partner) return
    if (partner.status === 'locked' || partner.status === 'declined') {
      return update(id, 'request', {
        accessExpired: false,
        requestedOn: formatAccessDate(new Date()),
        consentCode: newConsentCode(),
      })
    }
    partner.consentCode ??= newConsentCode()
    partner.requestedOn ??= formatAccessDate(new Date())
    return partner
  }

  /** Marks a partner request as active (without sending any email) when finished in link-only mode. */
  function activateLinkRequest(id: string): PartnerScore | undefined {
    return ensurePending(id)
  }

  /** Copies the consent link to clipboard (never opens native browser share). */
  async function copyConsentLink(id: string, activateRequest = false): Promise<boolean> {
    const partner = activateRequest ? ensurePending(id) : partners.value.find((item) => item.id === id)
    if (!partner) return false
    const ok = await writeClipboard(buildConsentUrl(partner.id))
    if (ok) {
      show({
        variant: 'success',
        title: 'Consent link copied',
        description: `Share it with ${partner.name} to request their score.`,
      })
    } else {
      show({
        variant: 'error',
        title: 'Could not copy the link',
        description: 'Open the consent page and copy the link from the address bar.',
      })
    }
    return ok
  }

  /** Sends the consent request email to one or more recipient addresses entered in the Share dialog. */
  function sendRequestEmails(id: string, recipients: string[]) {
    const partner = ensurePending(id)
    if (!partner || !recipients.length) return
    const merged = [...(partner.sentEmails ?? [])]
    for (const addr of recipients) {
      if (!merged.some((existing) => existing.toLowerCase() === addr.toLowerCase())) {
        merged.push(addr)
      }
    }
    partner.sentEmails = merged
    partner.email ||= merged[0]
    const summary =
      recipients.length === 1
        ? `Sent to ${recipients[0]}.`
        : `Sent to ${recipients[0]} and ${recipients.length - 1} ${recipients.length - 1 === 1 ? 'other' : 'others'}.`
    show({
      variant: 'success',
      title: `Request emailed to ${partner.name}`,
      description: summary,
    })
  }

  /** The partner's reply from the consent link. No snackbar: the person on that page is the partner, not the requester. */
  function answerFromLink(id: string, accepted: boolean) {
    const partner = partners.value.find((item) => item.id === id)
    if (!partner) return
    // A link opened in a fresh tab starts from the demo data, where the request was not sent yet.
    if (partner.status === 'locked') {
      partner.status = 'pending'
      partner.requestedOn ??= formatAccessDate(new Date())
      partner.consentCode ??= newConsentCode()
    }
    update(id, accepted ? 'accept' : 'decline', {
      authKeyReady: accepted ? true : partner.authKeyReady,
      ...(accepted ? { accessUntil: accessUntil(new Date()) } : {}),
    })
  }

  function completeSetup(id: string) {
    update(id, null, { onAchilles: true, authKeyReady: true })
  }

  function answerReceived(id: string, accepted: boolean) {
    const item = received.value.find((entry) => entry.id === id)
    if (!item || item.status !== 'pending') return
    item.status = accepted ? 'accepted' : 'declined'
    if (accepted) item.accessUntil = accessUntil(new Date())
    show(
      accepted
        ? { variant: 'success', title: `You shared your score with ${item.name}`, description: `They can see it until ${item.accessUntil}.` }
        : { variant: 'neutral', title: `You declined ${item.name}'s request`, description: 'They will not see your score.' },
    )
  }

  /** Stops sharing the signed-in company's report with a company it accepted earlier. */
  function revokeReceived(id: string) {
    const item = received.value.find((entry) => entry.id === id)
    if (!item || item.status !== 'accepted') return
    item.status = 'revoked'
    show({ variant: 'neutral', title: `${item.name} can no longer see your report`, description: 'Copies they already downloaded stay with them.' })
  }

  function lookup(value: string): PartnerLookup {
    const digits = npwpDigits(value)
    if (digits.length !== 15 && digits.length !== 16) return { kind: 'invalid' }
    const { npwp16 } = normalizeNpwpPair(digits)
    const match = (npwp: string) => npwp === digits || npwp === npwp16 || `0${npwp}` === npwp16
    const partner = partners.value.find((item) => match(item.npwp))
    if (partner) {
      return { kind: 'portfolio', partner, company: buildCompanyIdentity(partner.npwp, partner.name) }
    }
    const listed = achillesDirectory.find((item) => match(item.npwp))
    if (listed) {
      return { kind: 'registered', partner: listed, company: buildCompanyIdentity(listed.npwp, listed.name) }
    }
    return { kind: 'external', npwp16, company: buildCompanyIdentity(npwp16) }
  }

  /** Ensures any looked-up company (portfolio, Achilles directory, or external DJP NPWP) is in the portfolio list and returns its id. */
  function ensureFromLookup(found: Exclude<PartnerLookup, { kind: 'invalid' }>): string {
    if (found.kind === 'portfolio') return found.partner.id
    if (found.kind === 'registered') {
      addFromDirectory(found.partner.id)
      return found.partner.id
    }
    const existing = partners.value.find((item) => item.npwp === found.npwp16)
    if (existing) return existing.id
    const id = `djp-${found.npwp16}`
    const score = 1.6 + (Number(found.npwp16.slice(-4)) % 30) / 10
    partners.value.unshift({
      id,
      name: found.company.name,
      initials: companyInitials(found.company.name),
      npwp: found.npwp16,
      email: '',
      lastTransaction: '',
      onAchilles: false,
      authKeyReady: false,
      score,
      updatedOn: '01 Nov 2026',
      status: 'locked',
    })
    return id
  }

  /**
   * Any buyer has a score from their tax data, Achilles account or not, so a buyer we do not know yet
   * joins the portfolio locked and the usual request dialog takes over. Prototype: the score is a demo value.
   */
  function addBuyer(buyer: { name: string; npwp: string; email: string }) {
    const npwp = npwpDigits(buyer.npwp)
    const existing = partners.value.find((item) => item.npwp === npwp || item.npwp === `0${npwp}`)
    if (existing) return existing
    const id = `buyer-${npwp}`
    const initials = companyInitials(buyer.name)
    const score = 1.5 + (Number(npwp.slice(-4)) % 30) / 10
    partners.value.push({ id, name: buyer.name, initials, npwp, email: buyer.email, lastTransaction: '', onAchilles: false, authKeyReady: true, score, updatedOn: '01 Nov 2026', status: 'locked' })
    return partners.value[partners.value.length - 1]
  }

  /** Adds a registered company found by NPWP to the portfolio, locked, so the usual request dialog can send the request. */
  function addFromDirectory(id: string) {
    const listed = achillesDirectory.find((item) => item.id === id)
    if (listed && !partners.value.some((item) => item.id === id)) {
      partners.value.unshift({ ...listed, lastTransaction: '', status: 'locked' })
    }
  }

  return {
    partners,
    received,
    partnerSeedMode,
    partnerOnboardingSeen,
    setPartnerSeedMode,
    markPartnerOnboardingSeen,
    activateLinkRequest,
    copyConsentLink,
    sendRequestEmails,
    answerFromLink,
    completeSetup,
    answerReceived,
    revokeReceived,
    lookup,
    ensureFromLookup,
    addFromDirectory,
    addBuyer,
  }
}
