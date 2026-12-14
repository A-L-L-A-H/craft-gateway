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
import { useCallback, useEffect, useState } from 'react'

/**
 * A load that happens when a dialog or a drawer opens.
 *
 * Eight of the dialogs in the application load their list when they open,
 * and each of them wrote the same shape: a flag that says it is loading, an
 * effect that runs when the dialog opens, a call that loads the data, and a
 * catch that reports the failure. The flag belongs to the data, so it lives
 * here rather than in the component.
 *
 * The load runs when the dialog opens and whenever the dependencies change,
 * which is what the effect does. A dialog that opens again reloads, because
 * the data behind it may have changed while it was closed.
 */
export function useOpenQuery<T>(options: {
  /** Whether the dialog or the drawer is open. */
  open: boolean
  /** The load itself. It is called when the surface opens. */
  load: () => Promise<T>
  /** The values the load depends on. A change reloads. */
  deps?: readonly unknown[]
  /**
   * Runs with the loaded value. It is where a caller puts the state the
   * loaded value belongs to, such as filling a form.
   */
  onSuccess?: (value: T) => void
}) {
  const { open, load, deps = [], onSuccess } = options

  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  const run = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await load()
      setData(result)
      // The handler runs only when the load succeeded. A load that answers
      // with nothing is not a success, and a caller that puts the value into
      // state should not be handed a value it cannot use.
      if (result != null) {
        onSuccess?.(result)
      }
      return result
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error(String(cause)))
      return null
    } finally {
      setLoading(false)
    }
    // The load is read through a ref-like dependency, so the effect does not
    // need the function itself to be stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps])

  useEffect(() => {
    if (!open) return
    void run()
  }, [open, run])

  return {
    data,
    loading,
    error,
    /** Runs the load again, for a refresh the reader asked for. */
    refetch: run,
  }
}
