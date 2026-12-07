import type { DictKey } from '@/lib/i18n/dict'
import type { UserRole } from '@/lib/database.types'

/**
 * A few coherent doors instead of thirteen pages.
 *
 * The mockups proposed four — Today, Udhaar, Pump, More — but "Pump" ended up
 * holding two unrelated ideas: the fuel itself, and money going out. Nobody
 * hunting for the bank deposit thinks to look under Pump, so the feature was
 * hidden while sitting two clicks away. Splitting that door keeps the spirit
 * of the idea (few, obvious choices) and fixes the junk drawer.
 *
 * The doors are named for what is behind them, not for the trade's word for
 * it: Customers, not Udhaar — the udhaar is what a customer owes, and the
 * door is the people. Stock, not Fuel, because what you go there to ask is
 * how much is left. A door and a page inside it never share a name.
 */
export type TabKey = 'today' | 'customers' | 'stock' | 'money' | 'setup'

export interface NavItem {
  href: string
  key: DictKey
  /** One plain line on what the page is for — what the Getting started map
   *  says about it, so a page cannot be added without being explained. */
  hint: DictKey
  ownerOnly?: boolean
  /** Pages the header's date stepper governs. */
  dated?: boolean
}

/*
 * Five doors, each holding one idea, regrouped for somebody new to the app:
 *
 *  Today      the day's work, in the order it is done
 *  Customers  everything udhaar — the people, the slips, the bills, payments
 *  Stock      the fuel
 *  Money      money going out, and the owner's reports on all of it
 *  Setup      what is done once — getting started, the pump, its people and
 *             logins — plus the change history and your own password
 *
 * "Expense" used to hold Staff and Bank, neither of which is an expense, and
 * "More" was eight unrelated pages with Reports hidden among them. The first
 * page of a door is where its tab lands, so Money opens on Reports for the
 * owner and on Running costs for the manager, who cannot see Reports.
 */
export const TABS: { key: TabKey; label: DictKey; items: NavItem[] }[] = [
  {
    key: 'today',
    label: 'tab.today',
    items: [
      { href: '/', key: 'nav.dashboard', hint: 'where.today', dated: true },
      { href: '/rates', key: 'nav.rates', hint: 'where.rates' },
      { href: '/shifts', key: 'nav.shifts', hint: 'where.shifts', dated: true },
      { href: '/moneylog', key: 'nav.money', hint: 'where.moneylog', dated: true },
      { href: '/day', key: 'nav.day', hint: 'where.day', dated: true },
      { href: '/daybook', key: 'nav.daybook', hint: 'where.daybook', dated: true },
    ],
  },
  {
    key: 'customers',
    label: 'tab.udhaar',
    items: [
      { href: '/customers', key: 'nav.customers', hint: 'where.customers' },
      { href: '/credit', key: 'nav.credit', hint: 'where.credit', dated: true },
      { href: '/invoices', key: 'nav.invoices', hint: 'where.invoices' },
      { href: '/payments', key: 'nav.payments', hint: 'where.payments' },
    ],
  },
  {
    key: 'stock',
    label: 'tab.fuel',
    items: [
      { href: '/stock', key: 'nav.stock', hint: 'where.stock' },
      { href: '/cng', key: 'nav.cng', hint: 'where.cng' },
    ],
  },
  {
    key: 'money',
    label: 'tab.money',
    items: [
      { href: '/reports', key: 'nav.reports', hint: 'where.reports', ownerOnly: true },
      { href: '/expenses', key: 'nav.expenses', hint: 'where.expenses' },
      { href: '/bank', key: 'nav.bank', hint: 'where.bank' },
      { href: '/staff/pay', key: 'nav.staffPay', hint: 'where.staff-pay' },
    ],
  },
  {
    key: 'setup',
    label: 'tab.setup',
    items: [
      { href: '/start', key: 'nav.setup', hint: 'where.start' },
      { href: '/settings', key: 'nav.pumpDetails', hint: 'where.settings' },
      { href: '/settings/equipment', key: 'nav.equipment', hint: 'where.settings-equipment' },
      { href: '/staff', key: 'nav.staff', hint: 'where.staff' },
      { href: '/people', key: 'nav.logins', hint: 'where.people' },
      { href: '/permissions', key: 'nav.permissions', hint: 'where.permissions' },
      { href: '/audit', key: 'nav.audit', hint: 'where.audit', ownerOnly: true },
      { href: '/account', key: 'nav.account', hint: 'where.account' },
    ],
  },
]

export function visibleItems(tab: TabKey, role: UserRole) {
  return (
    TABS.find((t) => t.key === tab)?.items.filter(
      (i) => !i.ownerOnly || role === 'owner',
    ) ?? []
  )
}

/** The page a path belongs to: the longest href it sits under, so
 *  /staff/pay is Money's and /staff is Setup's, and '/' only matches itself. */
export function itemForPath(pathname: string) {
  const under = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)
  return TABS.flatMap((t) => t.items.map((item) => ({ tab: t.key, item })))
    .filter(({ item }) => under(item.href))
    .sort((a, b) => b.item.href.length - a.item.href.length)[0]
}

/** Which tab owns a path. */
export function tabForPath(pathname: string): TabKey {
  return itemForPath(pathname)?.tab ?? 'today'
}

export function isDatedPath(pathname: string): boolean {
  return itemForPath(pathname)?.item.dated ?? false
}
