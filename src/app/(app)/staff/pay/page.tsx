import Link from 'next/link'
import { requireBackOffice, pumpToday } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { getT } from '@/lib/i18n/server'
import { formatDate, money, monthEnd } from '@/lib/format'
import type { Staff, StaffPayment } from '@/lib/database.types'
import {
  Badge, Card, CardHeader, Empty, PageHeader, Stat, TableWrap, Td, Th,
} from '@/components/ui'
import { DeleteButton } from '@/components/DeleteButton'
import { EditableRow } from '@/components/EditableRow'
import { Collapsible } from '@/components/Collapsible'
import { MonthPicker } from '@/components/MonthPicker'
import { EditStaffPaymentForm } from '../EditStaffPaymentForm'
import { PayStaffForm } from '../StaffForms'
import { deleteStaffPayment } from '../actions'

export const dynamic = 'force-dynamic'

interface PaymentRow extends StaffPayment {
  staff: { name: string } | null
}

/**
 * What the fillers are paid. It used to share a page with the roster, which
 * put salary under Setup and the people under Expense at once; paying
 * somebody is money going out, so it sits behind the Money door beside
 * running costs and the bank, and the roster sits with the rest of setup.
 */
export default async function StaffPayPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>
}) {
  const session = await requireBackOffice()
  const t = await getT()
  const supabase = await createClient()
  const today = pumpToday(session)
  const month = (await searchParams).month || today.slice(0, 7)

  const [staffRes, paymentsRes] = await Promise.all([
    supabase.from('staff').select('*').eq('is_active', true).order('name'),
    supabase
      .from('staff_payments')
      .select('*, staff(name)')
      .gte('payment_date', `${month}-01`)
      .lte('payment_date', monthEnd(`${month}-01`))
      .order('payment_date', { ascending: false }),
  ])

  const active = (staffRes.data ?? []) as Staff[]
  const payments = (paymentsRes.data ?? []) as unknown as PaymentRow[]

  // A deduction reduces what is owed rather than adding to what was paid out.
  const paidOut = payments
    .filter((p) => p.type !== 'deduction')
    .reduce((s, p) => s + Number(p.amount), 0)
  const salaryBill = active.reduce((s, m) => s + Number(m.monthly_salary), 0)

  return (
    <>
      <PageHeader title={t('nav.staffPay')} action={<MonthPicker month={month} />} />

      {/* Two salary figures sat side by side with nothing to say how they
          related. One is what the pump owes every month; the other is what
          actually went out of the box this one. */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat label={t('staff.workingHere')} value={String(active.length)} />
        <Stat
          label={t('staff.monthlyBill')}
          value={money(salaryBill)}
          hint={t('staff.monthlyBillHint')}
        />
        <Stat
          label={t('staff.paidThisMonth')}
          value={money(paidOut)}
          hint={
            salaryBill > 0
              ? `${t('staff.ofTheBill')} ${Math.round((paidOut / salaryBill) * 100)}%`
              : undefined
          }
          tone="accent"
        />
      </div>

      <div className="mb-4 flex flex-col gap-3">
        {active.length > 0 ? (
          <Collapsible title={t('staff.pay')}>
            <PayStaffForm staff={active} today={today} />
          </Collapsible>
        ) : (
          <p className="text-[13.5px] text-neutral-700">
            {t('staff.noneToPay')}{' '}
            <Link href="/staff" className="font-semibold text-accent">
              {t('nav.staff')} →
            </Link>
          </p>
        )}
      </div>

      <div>
        <Card>
          <CardHeader title={t('staff.payments')} />
          {payments.length === 0 ? (
            <Empty>{t('common.none')}</Empty>
          ) : (
            <TableWrap>
              <thead>
                <tr>
                  <Th>{t('common.date')}</Th>
                  <Th>{t('staff.title')}</Th>
                  <Th>{t('common.category')}</Th>
                  <Th>{t('staff.month')}</Th>
                  <Th className="text-right">{t('common.amount')}</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <EditableRow
                    key={p.id}
                    span={5}
                    label="Edit payment"
                    cells={<>
                    <Td className="whitespace-nowrap">{formatDate(p.payment_date)}</Td>
                    <Td className="font-medium">{p.staff?.name ?? '—'}</Td>
                    <Td>
                      <Badge tone={p.type === 'deduction' ? 'danger' : 'neutral'}>
                        {t(`staff.type.${p.type}`)}
                      </Badge>
                    </Td>
                    <Td className="text-neutral-600">
                      {p.period_month ? p.period_month.slice(0, 7) : '—'}
                    </Td>
                    <Td className="tabular text-right font-semibold">
                      {money(p.amount)}
                    </Td>
                    </>}
                    actions={
                      <DeleteButton
                        action={deleteStaffPayment}
                        fields={{ id: p.id }}
                        label="Delete payment"
                      />
                    }
                    form={<EditStaffPaymentForm payment={p} />}
                  />
                ))}
              </tbody>
            </TableWrap>
          )}
        </Card>
      </div>
    </>
  )
}
