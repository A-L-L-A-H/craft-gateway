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
import {
  Zap,
  Shield,
  Gauge,
  DollarSign,
  Users,
  HeartHandshake,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { AnimateInView } from '@/components/animate-in-view'

interface FeaturesProps {
  className?: string
}

export function Features(_props: FeaturesProps) {
  const { t } = useTranslation()

  const features = [
    {
      id: 'failover',
      num: '01',
      title: t('Failover you can read'),
      desc: t(
        'A provider dies mid-stream and the retry shows up in the request log with the upstream error, the fallback target and the extra latency — never a silent retry.'
      ),
      span: 'md:col-span-2',
      icon: <Zap className='size-4 text-blue-400' />,
      visual: (
        <div className='mt-4 grid grid-cols-3 gap-2'>
          {['OpenAI', 'Claude', 'Gemini', 'DeepSeek', 'Qwen', 'Llama'].map(
            (name) => (
              <div
                key={name}
                className='border-border/30 bg-muted/20 text-muted-foreground flex items-center justify-center rounded-lg border px-3 py-2 text-xs transition-colors duration-300 hover:border-blue-500/30 hover:bg-blue-500/5'
              >
                {name}
              </div>
            )
          )}
        </div>
      ),
    },
    {
      id: 'cost',
      num: '02',
      title: t('Cost per team, not per invoice'),
      desc: t(
        'Tag every key to a team or a product line. Spend lands per team, per model, per hour, with the token split that produced it.'
      ),
      span: 'md:col-span-1',
      icon: <Shield className='size-4 text-emerald-400' />,
      visual: (
        <div className='mt-4 flex items-center justify-center'>
          <div className='relative'>
            <div className='flex size-16 items-center justify-center rounded-2xl border border-emerald-500/20 bg-emerald-500/5'>
              <Shield
                className='size-7 text-emerald-500/70'
                strokeWidth={1.5}
              />
            </div>
            <div className='absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-emerald-500'>
              <svg
                className='size-2.5 text-white'
                fill='none'
                viewBox='0 0 24 24'
                stroke='currentColor'
                strokeWidth={3}
              >
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  d='m4.5 12.75 6 6 9-13.5'
                />
              </svg>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'billing',
      num: '03',
      title: t('Billing that reconciles'),
      desc: t(
        'Users see their own balance before they hit a wall. Prepaid quotas, rate limits and refunds all post to the same ledger, so the number on the dashboard is the number on the invoice.'
      ),
      span: 'md:col-span-1',
      icon: <DollarSign className='size-4 text-amber-400' />,
      visual: (
        // A ledger: the same line the dashboard shows, so the claim on this
        // page is the thing the product actually does.
        <div className='border-border/40 divide-border/40 divide-y border'>
          {[
            { label: t('Balance'), value: '$42.18', state: 'ok' },
            { label: t('Prepaid quota'), value: '$100.00', state: 'ok' },
            { label: t('Rate limit'), value: '60 rpm', state: 'ok' },
            { label: t('Refund'), value: '+$3.40', state: 'refund' },
          ].map((row) => (
            <div
              key={row.label}
              className='flex items-center justify-between gap-4 px-3 py-2.5'
            >
              <span className='text-muted-foreground text-xs'>{row.label}</span>
              <span className='font-mono text-xs tabular-nums'>
                {row.value}
              </span>
            </div>
          ))}
        </div>
      ),
    },
  ]

  const additionalFeatures = [
    {
      icon: <Users className='size-5' strokeWidth={1.5} />,
      title: t('Per-key limits'),
      desc: t(
        'Rate limits and quotas belong to the key, not to a shared pool. One runaway script cannot starve the rest of the team.'
      ),
    },
    {
      icon: <Gauge className='size-5' strokeWidth={1.5} />,
      title: t('Model routing rules'),
      desc: t(
        'Send a model, a group or a request shape to a specific upstream, and let the gateway pick a different one when latency crosses a threshold.'
      ),
    },
    {
      icon: <Zap className='size-5' strokeWidth={1.5} />,
      title: t('Load balancing'),
      desc: t(
        'Requests spread across healthy channels and step back when one stops answering.'
      ),
    },
    {
      icon: <HeartHandshake className='size-5' strokeWidth={1.5} />,
      title: t('Open source'),
      desc: t(
        'Self-hosted and extensible. The gateway is a plain Go binary next to a Postgres database.'
      ),
    },
  ]

  return (
    <section className='relative z-10 px-6 py-24 md:py-32'>
      <div className='mx-auto max-w-6xl'>
        <AnimateInView className='mb-14 max-w-lg'>
          <h2 className='text-2xl leading-tight font-bold tracking-tight md:text-3xl'>
            {t('Built for the part nobody demos')}
          </h2>
        </AnimateInView>

        {/*
          Three blocks separated by hairlines rather than eight numbered cards.
          A grid of identical rounded boxes is the shape every generated landing
          page converges on; a ruled list of three specific claims reads as
          something a person decided on.
        */}
        <div className='border-border/40 divide-border/40 divide-y border-y'>
          {features.map((f, i) => (
            <AnimateInView
              key={f.id}
              delay={i * 80}
              animation='fade-up'
              className='group grid gap-6 py-9 transition-colors duration-300 md:grid-cols-12 md:gap-10'
            >
              <div className='md:col-span-5'>
                <h3 className='text-lg font-semibold tracking-tight'>
                  {f.title}
                </h3>
                <p className='text-muted-foreground mt-2 max-w-md text-sm leading-relaxed'>
                  {f.desc}
                </p>
              </div>
              <div className='md:col-span-7 md:pl-10'>{f.visual}</div>
            </AnimateInView>
          ))}
        </div>

        {/* Additional features row */}
        <div className='mt-14 grid grid-cols-2 gap-8 md:grid-cols-4 md:gap-12'>
          {additionalFeatures.map((f, i) => (
            <AnimateInView
              key={f.title}
              delay={i * 100}
              animation='fade-up'
              className='flex flex-col items-center text-center'
            >
              <div className='text-muted-foreground border-border/50 bg-muted/30 group-hover:text-foreground mb-3 flex size-12 items-center justify-center rounded-xl border transition-colors'>
                {f.icon}
              </div>
              <h3 className='mb-1.5 text-sm font-semibold'>{f.title}</h3>
              <p className='text-muted-foreground max-w-[200px] text-xs leading-relaxed'>
                {f.desc}
              </p>
            </AnimateInView>
          ))}
        </div>
      </div>
    </section>
  )
}
