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

import { policyLabel } from '@/lib/policy-label'

import type { PolicyEvent } from './api'

/**
 * The routing trace for one request.
 *
 * This is the answer to the question an engineer actually opens the log to
 * ask — "why was my request slow, and where did it end up?" — so it reads as
 * a sequence of attempts rather than a list of decisions: one line per
 * attempt, the channel it went to, how long that took, and whether it
 * worked.
 *
 * The state is carried by shape as well as colour (a filled dot for the
 * attempt that succeeded, an open ring for the ones that did not), so the
 * trace is still readable without colour.
 */
export function PolicyDecisionRecord(props: {
  events: PolicyEvent[] | null
  channelNames?: Record<number, string>
}) {
  const { t } = useTranslation()
  const events = props.events ?? []

  return (
    <div>
      <ol aria-label={t('Request decision flow')} className='text-sm'>
        {events.map((event, index) => {
          const failed = event.decision.action === 'failure'
          const stopped = event.decision.action === 'stop'
          const succeeded = !failed && !stopped
          const isLast = index === events.length - 1
          // The colour follows the outcome, and it is picked before the
          // markup so the markup holds no choices of its own.
          let stateClassName = 'font-medium'
          if (stopped) {
            stateClassName = 'text-warning dark:text-warning font-medium'
          } else if (failed) {
            stateClassName = 'text-destructive font-medium'
          }
          return (
            <li
              key={`${event.attempt}:${event.channel_id ?? 0}:${event.decision.action}:${event.decision.reason}:${event.rule ?? ''}`}
              className='border-border/60 relative ml-3 min-w-0 border-l pb-4 pl-7 last:pb-0'
            >
              {/*
                The marker carries the outcome: a filled dot for the attempt
                that answered, an open ring for the ones that did not.
              */}
              <span
                aria-hidden='true'
                className={
                  succeeded
                    ? 'bg-primary ring-background absolute top-1 -left-[0.4375rem] size-2.5 rounded-full ring-4'
                    : 'bg-background border-muted-foreground/50 absolute top-1 -left-[0.3125rem] size-2.5 rounded-full border-2'
                }
              />
              <div className='flex flex-wrap items-baseline gap-x-2'>
                <span className={stateClassName}>
                  {policyLabel(t, event.decision.reason)}
                </span>
                {event.channel_id ? (
                  <span className='text-muted-foreground font-mono text-xs'>
                    {props.channelNames?.[event.channel_id] ??
                      `#${event.channel_id}`}
                  </span>
                ) : null}
              </div>
              <p className='text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-2 text-xs tabular-nums'>
                <span>
                  {t('Attempt')} {event.attempt + 1}
                </span>
                <span aria-hidden='true'>·</span>
                <span className='font-mono'>{event.elapsed_ms} ms</span>
                {event.group ? (
                  <>
                    <span aria-hidden='true'>·</span>
                    <span>{event.group}</span>
                  </>
                ) : null}
                {event.status ? (
                  <>
                    <span aria-hidden='true'>·</span>
                    <span className='font-mono'>HTTP {event.status}</span>
                  </>
                ) : null}
              </p>
              {event.rule || event.health ? (
                <p className='text-muted-foreground/70 mt-0.5 text-xs'>
                  {event.rule ? event.rule : ''}
                  {event.rule && event.health ? ' · ' : ''}
                  {event.health ? policyLabel(t, event.health) : ''}
                </p>
              ) : null}
              {isLast && succeeded ? (
                <p className='text-primary mt-1 text-xs font-medium'>
                  {t('Served by')}{' '}
                  {event.channel_id
                    ? (props.channelNames?.[event.channel_id] ??
                      `#${event.channel_id}`)
                    : ''}{' '}
                  · {event.elapsed_ms} ms
                </p>
              ) : null}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
