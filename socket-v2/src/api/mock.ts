/**
 * Mock layer for what TutorCruncher's widget API doesn't serve yet: packages of
 * lesson credit (ROADMAP §3.8) and the card payment that buys them (§3.5).
 * Everything else talks to TutorCruncher.
 *
 * When TutorCruncher ships them, `usePackages` and the two package POSTs move to the
 * real endpoints and this file goes away.
 */
import type { CreditPackage, PaymentConfig, SavedCard } from './types'

/** A package is a purchase, so it always takes a card. No `publishable_key`: the
 * payment step falls back to its simulated card form. */
export function mockPaymentConfig(): PaymentConfig {
  return { required: true, provider: 'stripe', mode: 'full' }
}

/** Packages the mock tenant sells: prepaid credit, some with a bonus. */
const MOCK_PACKAGES: CreditPackage[] = [
  {
    id: 1,
    name: 'Starter',
    summary: 'Enough for around three lessons. A simple way to try us out.',
    description:
      'Credit for roughly three one-hour lessons, so you can meet a tutor and see how your ' +
      'child gets on before committing to more.\n\n' +
      '- Use it on any subject and any tutor\n' +
      '- Online, at a centre or at home\n' +
      '- Never expires',
    cost: 150,
    bonus_credit: 0,
    icon: 'fa-seedling',
    icon_colour: '#0891b2',
  },
  {
    id: 2,
    name: 'Term',
    summary: 'Covers most of a term of weekly lessons, with a little extra on us.',
    description:
      'Our most popular package. Enough for a weekly lesson across most of a term, with ' +
      '**£30 of bonus credit** added when you buy.\n\n' +
      '- Use it on any subject and any tutor\n' +
      '- Change tutor or subject at any time\n' +
      '- Unused credit carries over',
    cost: 400,
    bonus_credit: 30,
    icon: 'fa-book-open',
    icon_colour: '#4f46e5',
  },
  {
    id: 3,
    name: 'Year',
    summary: 'A full year of weekly lessons at our best value.',
    description:
      'For families planning ahead: a weekly lesson for the whole school year, with ' +
      '**£120 of bonus credit** added when you buy.\n\n' +
      '- Use it on any subject and any tutor\n' +
      '- Split it between brothers and sisters\n' +
      '- Unused credit carries over to next year',
    cost: 1000,
    bonus_credit: 120,
    icon: 'fa-graduation-cap',
    icon_colour: '#15803d',
  },
]

/** GET /{key}/packages, which the backend does not serve yet. */
export function mockPackages(): Promise<CreditPackage[]> {
  return new Promise((resolve) => setTimeout(() => resolve(MOCK_PACKAGES), 400))
}

/** Stripe's canonical decline-test card, so the failure path is testable. */
function declinedCard(body: Record<string, unknown>, url: string): Promise<never> | null {
  const card = String(body.card_number ?? '').replace(/\s/g, '')
  if (card !== '4000000000000002') return null
  return new Promise((_, reject) =>
    setTimeout(
      () =>
        reject({
          msg: 'Your card was declined. Please try a different payment method.',
          url,
          status: 402,
        }),
      900,
    ),
  )
}

/** Cards a returning client has on file. */
const MOCK_SAVED_CARDS: SavedCard[] = [
  { id: 'pm_mock_visa', brand: 'Visa', last4: '4242', exp_month: 4, exp_year: 2029 },
]

const delay = <T>(value: T, ms: number): Promise<{ status: number; data: T }> =>
  new Promise((resolve) => setTimeout(() => resolve({ status: 201, data: value }), ms))

let purchaseSeq = 1

/**
 * Answers the package POSTs, which TutorCruncher doesn't serve yet. Returns null for
 * anything else, so the request goes to TutorCruncher.
 */
export function mockPost<T>(path: string, data: unknown): Promise<{ status: number; data: T }> | null {
  const body = (data ?? {}) as Record<string, unknown>
  if (path === 'package-intent') {
    // Open a PaymentIntent for a package. The amount comes from the package on the
    // server; the client only ever names which package it wants.
    console.debug('[socket:mock] package-intent', data)
    const pkg = MOCK_PACKAGES.find((p) => p.id === Number(body.package))
    if (!pkg) return Promise.reject({ msg: 'Package not found.', url: path, status: 404 })
    return delay(
      {
        purchase_id: `pk_mock_${purchaseSeq++}`,
        amount: pkg.cost,
        saved_cards: body.client_email ? [] : MOCK_SAVED_CARDS,
      } as T,
      600,
    )
  }

  if (path === 'package-confirm') {
    console.debug('[socket:mock] package-confirm', data)
    const declined = declinedCard(body, path)
    if (declined) return declined
    const pkg = MOCK_PACKAGES.find((p) => p.id === Number(body.package))
    if (!pkg) return Promise.reject({ msg: 'Package not found.', url: path, status: 404 })
    return delay(
      {
        purchase_id: String(body.purchase_id ?? ''),
        status: 'paid',
        package: pkg.id,
        amount_paid: pkg.cost,
        credit_added: pkg.cost + pkg.bonus_credit,
        account_created: Boolean(body.client_email),
        receipt_url: 'https://example.com/receipt/mock',
      } as T,
      900,
    )
  }

  return null
}
