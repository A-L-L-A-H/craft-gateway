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
import { useTranslation } from 'react-i18next'

import { AnimateInView } from '@/components/animate-in-view'

export function HowItWorks() {
  const { t } = useTranslation()

  const steps = [
    {
      num: '1',
      title: t('Configure'),
      desc: t(
        'Add your API keys, set up channels and configure access permissions'
      ),
    },
    {
      num: '2',
      title: t('Connect'),
      desc: t(
        'Connect through OpenAI, Claude, Gemini, and other compatible API routes'
      ),
    },
    {
      num: '3',
      title: t('Monitor'),
      desc: t('Track usage, costs and performance with real-time analytics'),
    },
  ]

  return (
    <section className='border-border/40 relative z-10 border-t px-6 py-24 md:py-32'>
      <div className='mx-auto max-w-6xl'>
        <AnimateInView className='mb-14 max-w-lg'>
          <h2 className='text-2xl font-bold tracking-tight md:text-3xl'>
            {t('Three steps to get started')}
          </h2>
        </AnimateInView>

        {/*
          A left-aligned ruled list. A centred row of three numbered circles is
          the shape every onboarding section converges on; the steps here read
          as a sequence of instructions instead.
        */}
        <div className='border-border/40 divide-border/40 divide-y border-y'>
          {steps.map((step, i) => (
            <AnimateInView
              key={step.num}
              delay={i * 80}
              animation='fade-up'
              className='group grid items-baseline gap-x-8 gap-y-3 py-8 md:grid-cols-12'
            >
              <div className='flex items-center gap-4 md:col-span-4'>
                <span className='text-muted-foreground font-mono text-xs tabular-nums'>
                  {step.num}
                </span>
                <h3 className='text-base font-semibold'>{step.title}</h3>
              </div>
              <p className='text-muted-foreground text-sm leading-relaxed md:col-span-8'>
                {step.desc}
              </p>
            </AnimateInView>
          ))}
        </div>
      </div>
    </section>
  )
}
