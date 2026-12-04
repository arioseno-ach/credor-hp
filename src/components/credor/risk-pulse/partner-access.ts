import { credorPartners } from '@/components/credor/partners'
import type { CompanyIdentity } from '@/components/credor/personalisation'

/** Where a partner's business risk score stands for the signed-in company. */
export type PartnerAccessStatus = 'locked' | 'pending' | 'unlocked' | 'declined'
export type PartnerAccessEvent = 'request' | 'accept' | 'decline' | 'expire'

export interface PartnerScore {
  id: string
  name: string
  initials: string
  npwp: string
  lastTransaction: string
  /** Whether the partner has an Achilles account and has set up its auth key; both are needed to consent. */
  onAchilles: boolean
  authKeyReady: boolean
  /** Business risk score on the 1 to 5 scale, shown only once access is granted. */
  score: number
  updatedOn: string
  status: PartnerAccessStatus
  /** True when a previously granted 90-day access window expired or was revoked by the partner. */
  accessExpired?: boolean
  requestedOn?: string
  accessUntil?: string
  /** Finance contact on file (suggested in the Share sheet, never auto-emailed unless added). */
  email: string
  /** Recipient addresses the user explicitly sent the consent link to via email. */
  sentEmails?: string[]
  /** Issued when a request is sent; the partner quotes it when they reply. */
  consentCode?: string
}

/** Prototype: every company's PDF report opens the same demo file. */
export const PARTNER_REPORT_URL = `${import.meta.env.BASE_URL}reports/risk-pulse-report-demo.html`

/** Days a granted access lasts before the score locks again. */
export const ACCESS_DAYS = 90

const transitions: Record<PartnerAccessStatus, Partial<Record<PartnerAccessEvent, PartnerAccessStatus>>> = {
  locked: { request: 'pending' },
  declined: { request: 'pending' },
  pending: { accept: 'unlocked', decline: 'declined' },
  unlocked: { expire: 'locked' },
}

/** Events that do not apply to the current status leave it unchanged. */
export function nextStatus(current: PartnerAccessStatus, event: PartnerAccessEvent): PartnerAccessStatus {
  return transitions[current][event] ?? current
}

/** Consent is verified with the NPWP and the DJP Online passphrase and auth key, so no Achilles account is needed. */
export function canConsent(partner: Pick<PartnerScore, 'authKeyReady'>): boolean {
  return partner.authKeyReady
}

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

export function formatAccessDate(date: Date): string {
  return dateFormat.format(date)
}

export function accessUntil(from: Date): string {
  const until = new Date(from)
  until.setDate(until.getDate() + ACCESS_DAYS)
  return formatAccessDate(until)
}

// A 16-digit NPWP that starts with 0 is a converted 15-digit one, so it reads in the familiar 15-digit form.
export function formatNpwp(npwp: string): string {
  const digits = npwp.replace(/\D/g, '')
  const legacy = digits.length === 16 && digits.startsWith('0') ? digits.slice(1) : digits.length === 15 ? digits : null
  if (legacy) return legacy.replace(/^(\d{2})(\d{3})(\d{3})(\d)(\d{3})(\d{3})$/, '$1.$2.$3.$4-$5.$6')
  return digits.length === 16 ? digits.replace(/(\d{4})(?=\d)/g, '$1 ') : npwp
}

// Demo data: the four Credor partners plus two more, spread over every state and account setup.
const extras = [
  { id: 'baja-perkasa', name: 'PT Baja Perkasa Konstruksi', initials: 'BP', lastTransaction: '2 months ago' },
  { id: 'sinar-pangan', name: 'CV Sinar Pangan Lestari', initials: 'SP', lastTransaction: '4 months ago' },
  // Shared scores across every band, Needs attention to Strong (Sumber Logistik is the Stable one).
  { id: 'arunika-tekstil', name: 'PT Arunika Tekstil Nusantara', initials: 'AT', lastTransaction: '1 month ago' },
  { id: 'bintang-retail', name: 'PT Bintang Retail Sejahtera', initials: 'BR', lastTransaction: '3 weeks ago' },
  { id: 'cahaya-farma', name: 'PT Cahaya Farma Indonesia', initials: 'CF', lastTransaction: '9 days ago' },
  { id: 'delta-energi', name: 'PT Delta Energi Lestari', initials: 'DE', lastTransaction: '5 days ago' },
  { id: 'graha-niaga', name: 'PT Graha Niaga Mandiri', initials: 'GN', lastTransaction: '3 months ago' },
]

const setup: Record<string, Pick<PartnerScore, 'npwp' | 'onAchilles' | 'authKeyReady' | 'score' | 'updatedOn' | 'status' | 'accessExpired' | 'requestedOn' | 'accessUntil' | 'email' | 'consentCode'>> = {
  'sumber-logistik': { npwp: '0213456789012000', onAchilles: true, authKeyReady: true, score: 3.9, updatedOn: '01 Nov 2026', status: 'unlocked', requestedOn: '28 Oct 2026', accessUntil: '28 Jan 2027', email: 'finance@sumberlogistik.co.id', consentCode: '39BB659995DCF373' },
  'cipta-digital': { npwp: '0318273645091000', onAchilles: true, authKeyReady: true, score: 2.4, updatedOn: '01 Nov 2026', status: 'locked', email: 'finance@ciptadigital.co.id' },
  'nusantara-teknologi': { npwp: '0745362718290000', onAchilles: true, authKeyReady: false, score: 4.4, updatedOn: '01 Oct 2026', status: 'locked', email: 'keuangan@nusantaratek.co.id' },
  'karya-utama': { npwp: '0928374651023000', onAchilles: false, authKeyReady: true, score: 3.1, updatedOn: '01 Nov 2026', status: 'locked', email: 'finance@karyautama.co.id' },
  'baja-perkasa': { npwp: '0164738291045000', onAchilles: true, authKeyReady: true, score: 1.6, updatedOn: '01 Nov 2026', status: 'declined', requestedOn: '10 Nov 2026', email: 'keuangan@bajaperkasa.co.id', consentCode: '82E0DFA84B148ADA' },
  'sinar-pangan': { npwp: '0582910374615000', onAchilles: true, authKeyReady: true, score: 3.5, updatedOn: '01 Nov 2026', status: 'pending', requestedOn: '20 Nov 2026', consentCode: '5C02E9A71B44F8D3', email: 'admin@sinarpangan.co.id' },
  'arunika-tekstil': { npwp: '0127483956012000', onAchilles: true, authKeyReady: true, score: 1.4, updatedOn: '01 Nov 2026', status: 'unlocked', requestedOn: '02 Nov 2026', accessUntil: '31 Jan 2027', email: 'finance@arunikatekstil.co.id', consentCode: 'A41C7E02D9B35F68' },
  'bintang-retail': { npwp: '0236594817023000', onAchilles: true, authKeyReady: true, score: 2.2, updatedOn: '01 Nov 2026', status: 'unlocked', requestedOn: '05 Nov 2026', accessUntil: '03 Feb 2027', email: 'keuangan@bintangretail.co.id', consentCode: 'B72D18F4C0E96A35' },
  'cahaya-farma': { npwp: '0345716920834000', onAchilles: true, authKeyReady: true, score: 3.0, updatedOn: '01 Nov 2026', status: 'unlocked', requestedOn: '08 Nov 2026', accessUntil: '06 Feb 2027', email: 'treasury@cahayafarma.co.id', consentCode: 'C3E9A15B7D204F81' },
  'delta-energi': { npwp: '0458203619745000', onAchilles: true, authKeyReady: true, score: 4.6, updatedOn: '01 Nov 2026', status: 'unlocked', requestedOn: '12 Nov 2026', accessUntil: '10 Feb 2027', email: 'finance@deltaenergi.co.id', consentCode: 'D85F2C6A1E39B074' },
  'graha-niaga': { npwp: '0619482736514000', onAchilles: true, authKeyReady: true, score: 3.4, updatedOn: '01 Nov 2026', status: 'locked', accessExpired: true, email: 'finance@grahaniaga.co.id' },
}

export function initialPartnerScores(): PartnerScore[] {
  return [...credorPartners, ...extras].map(({ id, name, initials, lastTransaction }) => ({
    id,
    name,
    initials,
    lastTransaction,
    ...setup[id],
  }))
}

/** What the consent sheet needs: who asks, whose score it is, and whether the owner can reply yet. */
export interface ConsentRequest {
  id: string
  requester: string
  owner: string
  onAchilles: boolean
  authKeyReady: boolean
}

/** Another company asking to see the signed-in company's score. */
export interface ReceivedRequest {
  id: string
  name: string
  initials: string
  npwp: string
  requestedOn: string
  status: 'pending' | 'accepted' | 'declined' | 'revoked'
  accessUntil?: string
  email: string
  consentCode: string
}

export function initialReceived(): ReceivedRequest[] {
  return [
    { id: 'rcv-mitra-kargo', name: 'PT Mitra Kargo Nusantara', initials: 'MK', npwp: '0738291045627000', requestedOn: '22 Nov 2026', status: 'pending', email: 'finance@mitrakargo.co.id', consentCode: 'CC397E35DB2713E1' },
    { id: 'rcv-arta-boga', name: 'PT Arta Boga Cemerlang', initials: 'AB', npwp: '0419283746510000', requestedOn: '18 Nov 2026', status: 'pending', email: 'treasury@artaboga.co.id', consentCode: '665B3A58AA8E4AD1' },
    { id: 'rcv-prima-retail', name: 'PT Prima Retail Indonesia', initials: 'PR', npwp: '0617283940152000', requestedOn: '02 Oct 2026', status: 'accepted', accessUntil: '31 Dec 2026', email: 'credit@primaretail.co.id', consentCode: '1A7F09C3D2E84B56' },
  ]
}

/** Companies registered on Achilles that are not yet in the portfolio; any valid NPWP outside these can also be looked up via DJP. */
export const achillesDirectory: Omit<PartnerScore, 'status' | 'lastTransaction'>[] = [
  { id: 'dir-samudra-energi', name: 'PT Samudra Energi Persada', initials: 'SE', npwp: '0827364519203000', onAchilles: true, authKeyReady: true, score: 3.3, updatedOn: '01 Nov 2026', email: 'finance@samudraenergi.co.id' },
  { id: 'dir-gemilang-tekstil', name: 'PT Gemilang Tekstil Abadi', initials: 'GT', npwp: '0293847561029000', onAchilles: true, authKeyReady: false, score: 2.1, updatedOn: '01 Nov 2026', email: 'admin@gemilangtekstil.co.id' },
]

const djpCompanyPrefixes = ['PT Sentosa', 'PT Mandala', 'PT Pratama', 'PT Wijaya', 'PT Nusantara', 'CV Berkah', 'PT Harmoni', 'PT Persada']
const djpCompanySuffixes = ['Niaga Utama', 'Karya Mandiri', 'Logistik Terpadu', 'Mitra Sejahtera', 'Pangan Abadi', 'Industri Jaya', 'Teknologi Solusi', ' Distribusi Indonesia']
const djpAddresses = [
  'Jl. Jend. Sudirman Kav. 52-53, Senayan, Kebayoran Baru, Jakarta Selatan, DKI Jakarta 12190',
  'Jl. HR Rasuna Said Blok X-5 Kav. 13, Setiabudi, Jakarta Selatan, DKI Jakarta 12950',
  'Jl. Raya Darmo No. 88, Tegalsari, Surabaya, Jawa Timur 60264',
  'Jl. Gatot Subroto No. 41, Malabar, Lengkong, Bandung, Jawa Barat 40262',
  'Jl. Pemuda No. 118, Sekayu, Semarang Tengah, Semarang, Jawa Tengah 50132',
]

/** Normalizes a 15- or 16-digit NPWP into its 16-digit form and formatted 15-digit legacy display. */
export function normalizeNpwpPair(raw: string): { npwp16: string; npwp15: string } {
  const digits = npwpDigits(raw)
  const npwp16 = digits.length === 15 ? `0${digits}` : digits
  const legacy15 = npwp16.startsWith('0') ? npwp16.slice(1) : npwp16.slice(0, 15)
  const npwp15 = legacy15.replace(/^(\d{2})(\d{3})(\d{3})(\d)(\d{3})(\d{3})$/, '$1.$2.$3.$4-$5.$6')
  return { npwp16, npwp15 }
}

/** Builds a DJP company identity card record for any known or newly looked-up 15/16-digit NPWP. */
export function buildCompanyIdentity(rawNpwp: string, knownName?: string): CompanyIdentity {
  const { npwp16, npwp15 } = normalizeNpwpPair(rawNpwp)
  const hash = [...npwp16].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) >>> 0, 11)
  const generatedName = `${djpCompanyPrefixes[hash % djpCompanyPrefixes.length]} ${djpCompanySuffixes[(hash >>> 3) % djpCompanySuffixes.length].trim()}`
  return {
    name: knownName ?? generatedName,
    npwp: npwp16.replace(/(\d{4})(?=\d)/g, '$1 '),
    npwp15,
    nitku: `${npwp16}000000`,
    address: djpAddresses[hash % djpAddresses.length],
  }
}

/** A 16-character hex code like the ones Achilles issues for consent requests. */
export function newConsentCode(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase()
}

/** Digits only; a valid NPWP has 15 or 16 of them. */
export function npwpDigits(value: string): string {
  return value.replace(/\D/g, '')
}

if (import.meta.env.DEV) {
  console.assert(nextStatus('locked', 'request') === 'pending', 'request locks to pending')
  console.assert(nextStatus('declined', 'request') === 'pending', 'a declined request can be sent again')
  console.assert(nextStatus('pending', 'accept') === 'unlocked', 'accept unlocks')
  console.assert(nextStatus('pending', 'decline') === 'declined', 'decline')
  console.assert(nextStatus('unlocked', 'expire') === 'locked', 'expiry locks again')
  console.assert(nextStatus('locked', 'accept') === 'locked', 'accept needs a pending request')
  console.assert(formatNpwp('0213456789012000') === '21.345.678.9-012.000', 'converted NPWP reads in 15-digit form')
  console.assert(formatNpwp('1234567890123456') === '1234 5678 9012 3456', 'native 16-digit NPWP is grouped')
  console.assert(initialPartnerScores().every((partner) => partner.npwp), 'every demo partner has setup data')
}
