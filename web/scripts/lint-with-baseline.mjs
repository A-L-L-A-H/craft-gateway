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
 * Runs the linter and fails on an error.
 *
 * The errors that used to be in the tree are fixed, so the run is clean. The
 * warnings that remain are the design drift: the raw palette classes and the
 * literal colours that do not follow the theme presets. Those are reported
 * but do not fail the run, because a vendor brand colour has to stay
 * literal.
 *
 * The warning count is printed so the remaining work is visible, and the
 * ceiling in scripts/lint-baseline.json keeps it from growing.
 */

import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const baselinePath = join(root, 'scripts', 'lint-baseline.json')

let maxWarnings
try {
  const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'))
  maxWarnings = baseline.maxWarnings
} catch (error) {
  console.error(
    `lint: cannot read the warning ceiling from ${baselinePath}: ${error.message}`
  )
  process.exit(1)
}

if (typeof maxWarnings !== 'number' || !Number.isFinite(maxWarnings)) {
  console.error(`lint: the warning ceiling in ${baselinePath} is not a number`)
  process.exit(1)
}

const result = spawnSync(
  'bunx',
  [
    'oxlint',
    '-c',
    '.oxlintrc.json',
    '--max-warnings',
    String(maxWarnings),
    '.',
  ],
  { cwd: root, stdio: 'inherit' }
)

if (result.error) {
  console.error(`lint: ${result.error.message}`)
  process.exit(1)
}

process.exit(result.status ?? 1)
