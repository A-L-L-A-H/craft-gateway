/*
Copyright (C) 2023-2026 A-L-L-A-H
CRAFT — GATEWAY — E-ISP

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

See NOTICE for the origin of this project.
*/
import { useRef, useEffect, useState, useCallback } from 'react'
import { useTranslation } from 'react-i18next'

import { getPricing } from '@/features/pricing/api'

interface CounterProps {
  end: number
  suffix?: string
  prefix?: string
  duration?: number
  decimals?: number
}

function Counter(props: CounterProps) {
  const { end, suffix = '', prefix = '', duration = 1600, decimals = 0 } = props
  const ref = useRef<HTMLSpanElement>(null)
  const startedRef = useRef(false)

  const formatValue = useCallback(
    (v: number) =>
      decimals > 0 ? v.toFixed(decimals) : Math.round(v).toLocaleString(),
    [decimals]
  )

  const animate = useCallback(() => {
    const el = ref.current
    if (!el) return
    const start = performance.now()
    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      el.textContent = `${prefix}${formatValue(eased * end)}${suffix}`
      if (progress < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }, [end, duration, prefix, suffix, formatValue])

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (mq.matches) {
      el.textContent = `${prefix}${formatValue(end)}${suffix}`
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !startedRef.current) {
          startedRef.current = true
          animate()
          observer.unobserve(el)
        }
      },
      { threshold: 0.5 }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [animate, end, prefix, suffix, formatValue])

  return (
    <span ref={ref} className='tabular-nums'>
      {prefix}0{suffix}
    </span>
  )
}

interface StatsProps {
  className?: string
}

interface StatItem {
  end: number
  suffix: string
  label: string
  decimals?: number
}

/**
 * The numbers on this band are read from the live instance, never asserted.
 * `/api/pricing` is public and already returns the catalogue the gateway
 * actually serves: `vendors` (upstream providers), `data` (billed models)
 * and `supported_endpoint` (route families).
 *
 * When the instance has no catalogue yet the band hides itself rather than
 * advertising a scale the server cannot show. A landing page that promises
 * 50+ providers over an empty catalogue is the exact tell we are removing.
 */
export function Stats(_props: StatsProps) {
  const { t } = useTranslation()
  const [stats, setStats] = useState<StatItem[] | null>(null)

  useEffect(() => {
    let cancelled = false
    getPricing()
      .then((res) => {
        if (cancelled) return
        const vendors = res.vendors?.length ?? 0
        const models = res.data?.length ?? 0
        const endpoints = Object.keys(res.supported_endpoint ?? {}).length
        // Nothing to be honest about yet.
        if (vendors === 0 && models === 0) {
          setStats([])
          return
        }
        setStats([
          {
            end: vendors,
            suffix: '',
            label: t('upstream providers connected'),
          },
          {
            end: models,
            suffix: '',
            label: t('models with live pricing'),
          },
          {
            end: endpoints,
            suffix: '',
            label: t('compatible API route families'),
          },
        ])
      })
      .catch(() => {
        if (!cancelled) setStats([])
      })
    return () => {
      cancelled = true
    }
  }, [t])

  // Still loading, or nothing to show: the band would be decoration.
  if (!stats || stats.length === 0) return null

  return (
    <div className='border-border/40 bg-muted/10 relative z-10 border-y'>
      <div className='mx-auto max-w-6xl px-6 py-10 md:py-12'>
        <div className='grid grid-cols-2 gap-8 md:grid-cols-4 md:gap-12'>
          {stats.map((s) => (
            <div
              key={s.label}
              className='flex flex-col items-center text-center'
            >
              <span className='text-2xl font-bold tracking-tight md:text-3xl'>
                <Counter end={s.end} suffix={s.suffix} decimals={s.decimals} />
              </span>
              <span className='text-muted-foreground mt-1.5 text-xs'>
                {s.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
