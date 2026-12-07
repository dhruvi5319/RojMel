import Link from 'next/link'
import { Check, Lock } from 'lucide-react'
import { isOwner, requireBackOffice } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { getT } from '@/lib/i18n/server'
import { TABS, visibleItems } from '@/lib/nav'
import { setupLeft, setupSteps, type SetupWho } from '@/lib/setup'
import type { DictKey } from '@/lib/i18n/dict'
import { Alert, Badge, Kicker, PageHeader } from '@/components/ui'

export const dynamic = 'force-dynamic'

/**
 * The first page a new owner or manager needs and the one nobody could find:
 * what has to be set up, in order and whose job each piece is, then what the
 * day looks like after that, then every page in the app with one line on what
 * it is for. Thirteen-odd pages behind five tabs are only "a few doors" once
 * somebody has said what is behind each one.
 *
 * The checklist is not stored anywhere — `setupSteps()` reads it off the data
 * each time, so it is ticked by doing the thing, never by pressing a box.
 */
export default async function GettingStarted() {
  const session = await requireBackOffice()
  const t = await getT()
  const supabase = await createClient()
  const owner = isOwner(session)
  const steps = await setupSteps(supabase, session.station)
  const left = setupLeft(steps)
  const required = steps.filter((s) => !s.optional)

  const whoLabel: Record<SetupWho, DictKey> = {
    owner: 'setup.whoOwner',
    office: 'setup.whoOffice',
    forecourt: 'setup.whoForecourt',
  }

  const daily: { href: string; label: DictKey }[] = owner
    ? [
        { href: '/', label: 'setup.dailyOwner1' },
        { href: '/day', label: 'setup.dailyOwner2' },
        { href: '/reports', label: 'setup.dailyOwner3' },
      ]
    : [
        { href: '/rates', label: 'setup.dailyManager1' },
        { href: '/moneylog', label: 'setup.dailyManager2' },
        { href: '/day', label: 'setup.dailyManager3' },
        { href: '/invoices', label: 'setup.dailyManager4' },
      ]

  return (
    <>
      <PageHeader title={t('setup.title')} subtitle={t('setup.subtitle')} />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)] lg:items-start">
        <section>
          <div className="mb-3 flex items-center gap-3">
            <Kicker>{t('dash.setupTitle')}</Kicker>
            <span className="tabular text-[12.5px] font-semibold text-neutral-700">
              {required.length - left.length} / {required.length} {t('setup.done')}
            </span>
          </div>

          {left.length === 0 ? (
            <div className="mb-3">
              <Alert tone="ok">{t('setup.allDone')}</Alert>
            </div>
          ) : null}

          <ol className="flex flex-col gap-2" data-testid="setup-steps">
            {steps.map((step, i) => {
              // The manager sees the owner's steps — she needs to know what
              // she is waiting on — but cannot be sent to a form she will
              // only be refused at.
              const blocked = step.who === 'owner' && !owner && !step.done
              const body = (
                <>
                  <span
                    className={`grid size-[27px] shrink-0 place-items-center rounded-full ${
                      step.done
                        ? 'bg-accent-2-400 text-accent-2-900'
                        : step.optional
                          ? 'border-2 border-neutral-400 text-[13px] font-semibold text-neutral-700'
                          : 'bg-accent font-[family-name:var(--font-heading)] text-[13px] text-bg'
                    }`}
                  >
                    {step.done ? <Check className="size-3.5" aria-hidden /> : i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span
                        className={`text-[14.5px] font-semibold ${
                          step.done ? 'text-neutral-700 line-through decoration-1' : ''
                        }`}
                      >
                        {t(step.label)}
                      </span>
                      <Badge tone={step.who === 'owner' ? 'accent' : 'neutral'}>
                        {t(whoLabel[step.who])}
                      </Badge>
                      {step.optional ? (
                        <Badge tone="outline">{t('setup.optional')}</Badge>
                      ) : null}
                      {step.have ? (
                        <span className="tabular text-[12px] text-neutral-700">{step.have}</span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block text-[12.5px] text-neutral-700">
                      {t(step.why)}
                    </span>
                    {blocked ? (
                      <span className="mt-1 inline-flex items-center gap-1 text-[12px] font-semibold text-accent-800">
                        <Lock className="size-3" aria-hidden />
                        {t('setup.ownersPart')}
                      </span>
                    ) : null}
                  </span>
                  {!blocked && !step.done ? (
                    <span className="shrink-0 self-center text-[13px] font-semibold text-accent">
                      {t('setup.go')} →
                    </span>
                  ) : null}
                </>
              )
              return (
                <li key={step.key} data-step={step.key} data-done={step.done}>
                  {blocked ? (
                    <div className="flex items-start gap-3 rounded-[var(--radius-step)] bg-neutral-200 px-4 py-3">
                      {body}
                    </div>
                  ) : (
                    <Link
                      href={step.href}
                      className="flex items-start gap-3 rounded-[var(--radius-step)] bg-surface px-4 py-3 transition hover:bg-accent-100"
                    >
                      {body}
                    </Link>
                  )}
                </li>
              )
            })}
          </ol>

          <div className="mt-6 rounded-[var(--radius-card)] bg-neutral-200 px-5 py-4">
            <Kicker>{t('setup.dailyTitle')}</Kicker>
            <ol className="mt-3 flex flex-col gap-2">
              {daily.map((d, i) => (
                <li key={d.label}>
                  <Link
                    href={d.href}
                    className="flex items-center gap-3 text-[13.5px] hover:text-accent"
                  >
                    <span className="grid size-[22px] shrink-0 place-items-center rounded-full bg-surface text-[12px] font-semibold">
                      {i + 1}
                    </span>
                    {t(d.label)}
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Every page there is, under the door it lives behind — read off the
            same list the tabs are drawn from, so the map cannot fall behind. */}
        <section>
          <div className="mb-1">
            <Kicker>{t('setup.whereTitle')}</Kicker>
          </div>
          <p className="mb-3 text-[12.5px] text-neutral-700">{t('setup.whereSubtitle')}</p>
          <div className="flex flex-col gap-4">
            {TABS.map((tab) => {
              const items = visibleItems(tab.key, session.profile.role)
              if (items.length === 0) return null
              return (
                <div key={tab.key} className="rounded-[var(--radius-card)] bg-surface px-4 py-3">
                  <h2 className="text-[16px]">{t(tab.label)}</h2>
                  <ul className="mt-2 flex flex-col gap-2">
                    {items.map((item) => (
                      <li key={item.href}>
                        <Link href={item.href} className="group block">
                          <span className="text-[13.5px] font-semibold text-accent group-hover:underline">
                            {t(item.key)}
                          </span>
                          <span className="block text-[12.5px] text-neutral-700">
                            {t(item.hint)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        </section>
      </div>
    </>
  )
}
