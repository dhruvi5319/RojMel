import { requireBackOffice , pumpToday } from '@/lib/auth'
import { rotationRoleOn, shiftLabel } from '@/lib/shifts'
import { createClient } from '@/lib/supabase/server'
import { getT } from '@/lib/i18n/server'
import Link from 'next/link'
import { formatDate, money } from '@/lib/format'
import type { Staff, StaffWork } from '@/lib/database.types'
import { Badge, Card, CardHeader, Empty, PageHeader } from '@/components/ui'
import { Collapsible } from '@/components/Collapsible'
import { AddStaffForm, EditStaffForm } from './StaffForms'

export const dynamic = 'force-dynamic'

/**
 * Who works the pump: the roster, the shift each normally works, and what the
 * counter says they did this month. What they are paid is its own page under
 * Money (`/staff/pay`) — paying somebody is money going out, and adding a
 * filler is setting the pump up.
 */
export default async function StaffPage() {
  const session = await requireBackOffice()
  const t = await getT()
  const supabase = await createClient()
  const today = pumpToday(session)

  const [staffRes, workRes] = await Promise.all([
    supabase.from('staff').select('*').order('is_active', { ascending: false }).order('name'),
    // What the counter has recorded about each of them this month.
    supabase.from('v_staff_work').select('*'),
  ])

  const staff = (staffRes.data ?? []) as Staff[]
  const active = staff.filter((s) => s.is_active)
  const departed = staff.filter((s) => !s.is_active)
  const work = (workRes.data ?? []) as StaffWork[]
  const workOf = (id: string) => work.find((w) => w.staff_id === id)

  return (
    <>
      <PageHeader
        title={t('staff.title')}
        action={
          <Link href="/staff/pay" className="text-[13px] font-semibold text-accent">
            {t('nav.staffPay')} →
          </Link>
        }
      />

      <div className="mb-4 flex flex-col gap-3">
        <Collapsible title={t('staff.new')}>
          <AddStaffForm />
        </Collapsible>
      </div>

      <Card>
        <CardHeader title={t('staff.workingHere')} subtitle={t('staff.thisMonthHint')} />
        {active.length === 0 ? (
          <Empty>{t('common.none')}</Empty>
        ) : (
          <div className="flex flex-col divide-y divide-divider">
            {active.map((m) => (
              <details key={m.id} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-medium">
                      {m.name}
                      {m.name_gu ? (
                        <span className="text-neutral-600">({m.name_gu})</span>
                      ) : null}
                    </div>
                    {/* What the counter says they did, which the office could
                        not see at all until now. */}
                    <div className="tabular text-[12.5px] text-neutral-700">
                      {(() => {
                        const w = workOf(m.id)
                        // "Normally on" has no single stored answer for a
                        // rotating filler, so it is worked out for the week
                        // being looked at rather than read off a column.
                        const roster = m.rotates
                          ? m.rotation_role && m.rotation_set_on
                            ? rotationRoleOn(
                                m.rotation_role as 'Day' | 'Night',
                                m.rotation_set_on,
                                today,
                              )
                            : null
                          : m.default_shift
                        const bits = [
                          roster
                            ? `${shiftLabel(t, roster)}${m.rotates ? ` (${t('staff.thisWeek').toLowerCase()})` : ''}`
                            : null,
                          w && w.shifts_this_month > 0
                            ? `${w.shifts_this_month} ${
                                w.shifts_this_month === 1 ? t('staff.shift') : t('staff.shifts')
                              }`
                            : t('staff.noShiftsThisMonth'),
                          w && Number(w.cash_this_month) > 0
                            ? `${t('shift.cashHandedOver')} ${money(w.cash_this_month)}`
                            : null,
                          w && w.slips_this_month > 0
                            ? `${w.slips_this_month} ${t('credit.title').toLowerCase()}`
                            : null,
                          m.phone,
                        ].filter(Boolean)
                        return bits.join(' · ')
                      })()}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="tabular font-semibold">{money(m.monthly_salary)}</div>
                    <div className="text-[12px] text-neutral-700">{t('staff.perMonth')}</div>
                  </div>
                </summary>
                <div className="border-t border-divider bg-neutral-200 p-4">
                  <EditStaffForm member={m} today={today} />
                </div>
              </details>
            ))}
          </div>
        )}
      </Card>

      {/* People who have left keep their name on shifts, slips and the audit
          trail, so they stay in the book — but they are not the payroll. */}
      {departed.length > 0 ? (
        <div className="mt-4">
          <Card>
            <CardHeader title={t('staff.haveLeft')} subtitle={t('staff.haveLeftHint')} />
            <div className="flex flex-col divide-y divide-divider">
              {departed.map((m) => (
                <details key={m.id} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
                    <span className="min-w-0">
                      <span className="font-medium text-neutral-800">{m.name}</span>
                      {m.name_gu ? (
                        <span className="ml-1 text-neutral-700">({m.name_gu})</span>
                      ) : null}
                      <span className="tabular ml-2 text-[12.5px] text-neutral-700">
                        {workOf(m.id)?.last_worked
                          ? `${t('staff.lastWorked')} ${formatDate(workOf(m.id)!.last_worked)}`
                          : ''}
                      </span>
                    </span>
                    <Badge>{t('staff.left')}</Badge>
                  </summary>
                  <div className="border-t border-divider bg-neutral-200 p-4">
                    <EditStaffForm member={m} today={today} />
                  </div>
                </details>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

    </>
  )
}
