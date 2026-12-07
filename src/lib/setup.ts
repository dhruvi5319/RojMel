import type { SupabaseClient } from '@supabase/supabase-js'
import type { DictKey } from '@/lib/i18n/dict'

/**
 * Everything a new pump has to be told once before the counter can run a
 * shift, in the order it has to be told it — and whose job each piece is.
 *
 * Nothing here is ticked by hand. Every step reads the data it is about, so
 * the list can never say "done" over an empty table, and it never needs
 * remembering to untick: a pump whose only nozzle is retired is a pump with
 * no nozzles again.
 *
 * Whose job follows the rules, not the screen: equipment, the pump's own
 * details and the logins are the owner's (RLS refuses anyone else), rates,
 * fillers and customers are the office's, and the first shift is the
 * forecourt's, because only somebody standing at the pump can start one.
 */
export type SetupWho = 'owner' | 'office' | 'forecourt'

export interface SetupStep {
  key: string
  href: string
  label: DictKey
  why: DictKey
  who: SetupWho
  /** Optional steps are shown but never hold the pump back. */
  optional?: boolean
  done: boolean
  /** A short count of what is there already, when there is anything. */
  have?: string
}

export async function setupSteps(
  supabase: SupabaseClient,
  station: { legal_name?: string | null; gstin?: string | null; address?: string | null; phone?: string | null },
): Promise<SetupStep[]> {
  const [fuelsRes, tanksRes, nozzlesRes, cngRes, ratesRes, staffRes, accountsRes, custRes, shiftRes] =
    await Promise.all([
      supabase.from('fuel_types').select('id', { count: 'exact', head: true }).eq('is_active', true),
      supabase
        .from('tanks')
        .select('id, opening_stock_litres, opening_stock_date')
        .eq('is_active', true),
      supabase.from('nozzles').select('id', { count: 'exact', head: true }).eq('is_active', true),
      supabase
        .from('cng_dispensers')
        .select('id', { count: 'exact', head: true })
        .eq('is_active', true),
      supabase.from('v_fuel_rates').select('sale_rate'),
      supabase.from('staff').select('id', { count: 'exact', head: true }).eq('is_active', true),
      supabase.rpc('office_accounts'),
      supabase
        .from('customers')
        .select('id', { count: 'exact', head: true })
        .eq('is_walkin', false),
      supabase.from('shifts').select('id', { count: 'exact', head: true }),
    ])

  const fuels = fuelsRes.count ?? 0
  const tanks = (tanksRes.data ?? []) as {
    id: string
    opening_stock_litres: number
    opening_stock_date: string | null
  }[]
  const nozzles = nozzlesRes.count ?? 0
  const cng = cngRes.count ?? 0
  const rates = (ratesRes.data ?? []) as { sale_rate: number | null }[]
  const priced = rates.filter((r) => r.sale_rate != null).length
  const staff = staffRes.count ?? 0
  const accounts = (accountsRes.data ?? []) as { role: string; is_active: boolean }[]
  const has = (role: string) => accounts.some((a) => a.role === role && a.is_active)
  const customers = custRes.count ?? 0
  const shifts = shiftRes.count ?? 0
  // What prints on a bill. The name is typed when the pump is created; the
  // rest is what a customer's bill is missing until somebody fills it in.
  const billDetails = [station.legal_name, station.gstin, station.address, station.phone].filter(
    (v) => (v ?? '').trim() !== '',
  ).length

  // A tank with no opening stock is read as empty, and every "should be in
  // tank" figure after it is wrong by whatever was really there. A tank a
  // tanker has already been decanted into is past that point: its stock is
  // being counted from the deliveries, and asking again would nag a pump
  // that has been running for months.
  const unstocked = tanks.filter(
    (tk) => tk.opening_stock_date == null && Number(tk.opening_stock_litres) <= 0,
  )
  const delivered = await Promise.all(
    unstocked.map((tk) =>
      supabase
        .from('fuel_purchases')
        .select('id', { count: 'exact', head: true })
        .eq('tank_id', tk.id),
    ),
  )
  const stocked = tanks.length - delivered.filter((r) => (r.count ?? 0) === 0).length

  const steps: SetupStep[] = [
    {
      key: 'pump',
      href: '/settings',
      label: 'setup.pump',
      why: 'setup.pumpWhy',
      who: 'owner',
      done: billDetails >= 3,
      have: billDetails > 0 ? `${billDetails}/4` : undefined,
    },
    {
      key: 'equipment',
      href: '/settings/equipment',
      label: 'setup.equipment',
      why: 'setup.equipmentWhy',
      who: 'owner',
      done: fuels > 0 && nozzles + cng > 0,
    },
  ]

  // A CNG-only pump has no tanks, so there is nothing to put in one.
  if (tanks.length > 0 || cng === 0) {
    steps.push({
      key: 'stock',
      href: '/settings/equipment',
      label: 'setup.stock',
      why: 'setup.stockWhy',
      who: 'owner',
      done: tanks.length > 0 && stocked === tanks.length,
      have: tanks.length > 0 ? `${stocked}/${tanks.length}` : undefined,
    })
  }

  steps.push(
    {
      key: 'rates',
      href: '/rates',
      label: 'setup.rates',
      why: 'setup.ratesWhy',
      who: 'office',
      done: rates.length > 0 && priced === rates.length,
      have: rates.length > 0 ? `${priced}/${rates.length}` : undefined,
    },
    {
      key: 'staff',
      href: '/staff',
      label: 'setup.staff',
      why: 'setup.staffWhy',
      who: 'office',
      done: staff > 0,
      have: staff > 0 ? String(staff) : undefined,
    },
    {
      key: 'counter',
      href: '/people',
      label: 'setup.counter',
      why: 'setup.counterWhy',
      who: 'owner',
      done: has('counter'),
    },
    {
      key: 'manager',
      href: '/people',
      label: 'setup.manager',
      why: 'setup.managerWhy',
      who: 'owner',
      optional: true,
      done: has('manager'),
    },
    {
      key: 'customers',
      href: '/customers',
      label: 'setup.customers',
      why: 'setup.customersWhy',
      who: 'office',
      optional: true,
      done: customers > 0,
      have: customers > 0 ? String(customers) : undefined,
    },
    {
      key: 'firstShift',
      href: '/shifts',
      label: 'setup.firstShift',
      why: 'setup.firstShiftWhy',
      who: 'forecourt',
      done: shifts > 0,
    },
  )

  return steps
}

/** The required steps still to do — what holds the pump back. */
export function setupLeft(steps: SetupStep[]) {
  return steps.filter((s) => !s.optional && !s.done)
}
