'use client'

import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useTransition } from 'react'
import { useT } from '@/lib/i18n/client'
import { useLang } from '@/lib/i18n/client'
import { LANGS } from '@/lib/i18n/dict'
import { setLanguage } from '@/app/actions/language'
import { addDays } from '@/lib/format'
import { TABS, isDatedPath, tabForPath, visibleItems } from '@/lib/nav'
import type { UserRole } from '@/lib/database.types'

/* ── the five doors ─────────────────────────────────────────────────────── */

/** Along the top, where a desktop has the room. Hidden on a phone, which gets
 *  the same doors along the bottom instead. */
export function TabBar({ role }: { role: UserRole }) {
  const t = useT()
  const pathname = usePathname()
  const active = tabForPath(pathname)

  return (
    <nav aria-label={t('nav.doors')} className="no-print hidden gap-1 px-4 sm:flex sm:px-6">
      {TABS.map((tab) => {
        const items = visibleItems(tab.key, role)
        if (items.length === 0) return null
        const on = active === tab.key
        return (
          <Link
            key={tab.key}
            href={items[0].href}
            aria-current={on ? 'page' : undefined}
            className={`rounded-t-[18px] px-5 pt-3 pb-3.5 text-[14.5px] font-semibold whitespace-nowrap transition ${
              on ? 'bg-bg text-text' : 'text-neutral-600 hover:text-text'
            }`}
          >
            {t(tab.label)}
          </Link>
        )
      })}
    </nav>
  )
}

/**
 * On a phone the doors sit along the bottom, where a thumb reaches them —
 * the counter already works this way. Along the top they did not fit: the
 * fifth door was pushed off the edge with nothing to say the row scrolled,
 * and everything behind it (reports, settings, logins) was invisible.
 */
export function BottomTabBar({ role }: { role: UserRole }) {
  const t = useT()
  const pathname = usePathname()
  const active = tabForPath(pathname)
  const tabs = TABS.filter((tab) => visibleItems(tab.key, role).length > 0)

  return (
    <nav
      aria-label={t('nav.doors')}
      className="no-print fixed inset-x-0 bottom-0 z-30 grid border-t border-divider bg-surface px-1.5 pt-1.5 pb-[max(10px,env(safe-area-inset-bottom))] sm:hidden"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
    >
      {tabs.map((tab) => {
        const on = active === tab.key
        return (
          <Link
            key={tab.key}
            href={visibleItems(tab.key, role)[0].href}
            aria-current={on ? 'page' : undefined}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-[5px] text-[12px] ${
              on ? 'font-bold text-text' : 'font-semibold text-neutral-700'
            }`}
          >
            <span
              aria-hidden
              className={`h-[5px] w-7 rounded-full ${on ? 'bg-accent' : 'bg-transparent'}`}
            />
            {t(tab.label)}
          </Link>
        )
      })}
    </nav>
  )
}

/* ── the pages behind whichever door is open ────────────────────────────── */

export function PillBar({ role }: { role: UserRole }) {
  const t = useT()
  const pathname = usePathname()
  const params = useSearchParams()
  const items = visibleItems(tabForPath(pathname), role)
  const date = params.get('date')

  return (
    <div className="no-print flex flex-wrap gap-1.5 px-4 pt-4 sm:px-6">
      {/* The longest match wins, or a pill for /settings would light on
          /settings/equipment as well and neither would mean anything. */}
      {items.map((item) => {
        const matches = (href: string) =>
          href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)
        const best = items
          .filter((i) => matches(i.href))
          .sort((a, b) => b.href.length - a.href.length)[0]
        const on = best?.href === item.href
        // Carry the chosen day across the pages it governs.
        const href = item.dated && date ? `${item.href}?date=${date}` : item.href
        return (
          <Link
            key={item.href}
            href={href}
            aria-current={on ? 'page' : undefined}
            className={`rounded-full px-4 py-[7px] text-[12.5px] font-semibold transition ${
              on
                ? 'bg-accent text-bg'
                : 'bg-surface text-neutral-700 hover:bg-accent-100'
            }`}
          >
            {t(item.key)}
          </Link>
        )
      })}
    </div>
  )
}

/* ── one date governs the whole day ─────────────────────────────────────── */

export function DateStepper({ today }: { today: string }) {
  const pathname = usePathname()
  const params = useSearchParams()
  const router = useRouter()
  const date = params.get('date') || today

  if (!isDatedPath(pathname)) return null

  function go(next: string) {
    const q = new URLSearchParams(params)
    if (next === today) q.delete('date')
    else q.set('date', next)
    const qs = q.toString()
    router.push(qs ? `${pathname}?${qs}` : pathname)
  }

  const label = new Date(`${date}T12:00:00Z`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  })

  return (
    <div className="no-print flex items-center gap-2 rounded-full bg-bg py-1 pr-1.5 pl-3.5">
      <button
        type="button"
        onClick={() => go(addDays(date, -1))}
        aria-label="Previous day"
        className="cursor-pointer px-1 text-[15px] leading-none font-bold text-neutral-600 hover:text-text"
      >
        ‹
      </button>
      {/* A native date input: one tap gives the phone's own calendar, and the
          label stays readable while it is closed. */}
      <label className="relative cursor-pointer">
        <span className="text-[13px] font-semibold whitespace-nowrap">{label}</span>
        <input
          type="date"
          value={date}
          max={today}
          aria-label={label}
          onChange={(e) => e.target.value && go(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
      <button
        type="button"
        onClick={() => go(addDays(date, 1))}
        disabled={date >= today}
        aria-label="Next day"
        className="cursor-pointer px-1 text-[15px] leading-none font-bold text-neutral-600 hover:text-text disabled:opacity-35"
      >
        ›
      </button>
    </div>
  )
}

/* ── language ───────────────────────────────────────────────────────────── */

export function LanguageSeg({ compact = false }: { compact?: boolean }) {
  const lang = useLang()
  const [pending, startTransition] = useTransition()

  return (
    <div
      className="no-print inline-flex overflow-hidden rounded-full border border-divider"
      role="group"
      aria-label="Language"
    >
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          onClick={() => startTransition(() => setLanguage(l.code))}
          disabled={pending}
          aria-pressed={lang === l.code}
          className={`cursor-pointer px-3 py-[6px] text-[12px] leading-[1.5] transition ${
            lang === l.code
              ? 'bg-accent text-bg'
              : 'text-neutral-700 hover:bg-[color-mix(in_srgb,var(--color-text)_7%,transparent)]'
          }`}
        >
          {compact ? (l.code === 'en' ? 'EN' : 'ગુ') : l.label}
        </button>
      ))}
    </div>
  )
}
