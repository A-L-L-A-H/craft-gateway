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
/**
 * The tone a number or a state is shown in.
 *
 * Several features pick the same colours for the same meaning: a growth
 * that goes up is a success, one that goes down is destructive, a rank on
 * the podium is a warning. The choices lived in a nested conditional
 * expression in every file, so they were written out again each time and
 * could drift apart.
 */

/** The tone of a value that is shown as a badge or a chip. */
export type StatusTone =
  | 'success'
  | 'destructive'
  | 'warning'
  | 'muted'
  | 'info'

/** The classes for a tone, on a surface that carries its own background. */
const TONE_CLASSES: Record<StatusTone, string> = {
  success: 'bg-success/10 text-success dark:bg-success/20 dark:text-success',
  destructive:
    'bg-destructive/10 text-destructive dark:bg-destructive/20 dark:text-destructive',
  warning: 'bg-warning/10 text-warning dark:bg-warning/20 dark:text-warning',
  muted: 'bg-muted/10 text-muted dark:bg-muted/20 dark:text-muted',
  info: 'bg-info/10 text-info dark:bg-info/20 dark:text-info',
}

/** The classes for a tone, on a surface that carries no background of its own. */
const TONE_PLAIN_CLASSES: Record<StatusTone, string> = {
  success: 'text-success',
  destructive: 'text-destructive',
  warning: 'text-warning',
  muted: 'text-muted-foreground',
  info: 'text-info',
}

/** The classes for a tone. */
export function statusToneClasses(tone: StatusTone, plain = false): string {
  return plain ? TONE_PLAIN_CLASSES[tone] : TONE_CLASSES[tone]
}

/**
 * The tone of a change: up is a success, down is destructive, and no change
 * is muted.
 */
export function toneForChange(value: number): StatusTone {
  if (value > 0) return 'success'
  if (value < 0) return 'destructive'
  return 'muted'
}

/**
 * The tone of a rank. The first and the third place are a warning, the
 * second is muted, and the rest are plain.
 */
export function toneForRank(rank: number): StatusTone {
  if (rank === 1 || rank === 3) return 'warning'
  if (rank === 2) return 'muted'
  return 'muted'
}
