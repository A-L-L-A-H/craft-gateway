#!/usr/bin/env node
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
 * Replaces the raw Tailwind palette classes with the semantic tokens.
 *
 * The palette classes did not take part in the theme: the presets remap the
 * semantic surfaces, and a literal palette class stayed the same colour in
 * every preset and in both modes. This maps each palette family onto the
 * token that carries the same meaning, so a preset change reaches it.
 *
 * Only the class names are rewritten. A shade that means "a soft background"
 * becomes the token at low opacity, and a shade that means "the colour
 * itself" becomes the token at full strength.
 */

import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = process.cwd()

const SKIP_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'build',
  'coverage',
  '.tanstack',
])

/**
 * The palette families and the token that carries the same meaning.
 */
const FAMILY_TOKEN = {
  amber: 'warning',
  orange: 'warning',
  yellow: 'warning',
  lime: 'chart-3',
  emerald: 'success',
  green: 'success',
  teal: 'chart-2',
  cyan: 'chart-2',
  sky: 'info',
  blue: 'chart-1',
  indigo: 'chart-1',
  violet: 'chart-4',
  purple: 'chart-4',
  fuchsia: 'chart-5',
  pink: 'chart-5',
  rose: 'destructive',
  red: 'destructive',
  slate: 'muted',
  gray: 'muted',
  neutral: 'muted',
  stone: 'muted',
}

/**
 * The shades that mean "a soft background for the text", rather than the
 * colour itself. They become the token at low opacity.
 */
const SOFT_SHADES = new Set(['50', '100', '200'])

/** The utility that carries the colour: text, background, border and so on. */
const UTILITIES = [
  'text',
  'bg',
  'border',
  'ring',
  'fill',
  'stroke',
  'from',
  'via',
  'to',
  'outline',
  'decoration',
  'divide',
  'accent',
  'caret',
  'shadow',
  'placeholder',
]

// The optional tail carries an opacity suffix, which the rewrite keeps.
const PALETTE_CLASS = new RegExp(
  `\\b(${UTILITIES.join('|')})-(${Object.keys(FAMILY_TOKEN).join('|')})-(\\d{2,3})(\\/(?:\\d{1,3}))?\\b`,
  'g'
)

function walk(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      walk(full, files)
    } else if (/\.(?:ts|tsx)$/.test(entry.name)) {
      files.push(full)
    }
  }
  return files
}

function rewrite(source) {
  return source.replace(
    PALETTE_CLASS,
    (match, utility, family, shade, opacity) => {
      const token = FAMILY_TOKEN[family]
      if (!token) return match

      // A soft shade becomes the token at low opacity; a strong one becomes
      // the token itself. An opacity that was already written out stays.
      if (SOFT_SHADES.has(shade) && !opacity) {
        return `${utility}-${token}/10`
      }
      if (opacity) {
        return `${utility}-${token}${opacity}`
      }
      return `${utility}-${token}`
    }
  )
}

let changedFiles = 0
let changedClasses = 0

for (const file of walk(join(root, 'src'))) {
  const original = readFileSync(file, 'utf8')
  const updated = rewrite(original)
  if (updated === original) continue

  const count = (updated.match(PALETTE_CLASS) ?? []).length
  writeFileSync(file, updated, 'utf8')
  changedFiles += 1
  changedClasses += count
  console.log(`${relative(root, file)}: ${count}`)
}

console.log(`\nrewrote ${changedClasses} classes in ${changedFiles} files`)
