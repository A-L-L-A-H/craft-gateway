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
import { getFreshAuthHeaders } from '@/lib/auth-session'
import { createServerError } from '@/lib/server-error-message'

/**
 * A newline-delimited JSON stream from the server.
 *
 * The export endpoint and the model-pull endpoint both answer with one JSON
 * object per line. Reading that used to be written out twice, and each copy
 * had to remember to ask for fresh auth headers and to turn a failed response
 * into the same error the rest of the application raises.
 */

/** Read a newline-delimited JSON stream and hand each object to the caller. */
export async function readJsonLines(
  response: Response,
  onObject: (value: unknown) => void
): Promise<void> {
  if (!response.ok || !response.body) {
    const body: unknown = await response.json().catch(() => null)
    throw createServerError(body ?? { status: response.status })
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  for (;;) {
    const { done, value } = await reader.read()
    buffer += done ? decoder.decode() : decoder.decode(value, { stream: true })

    const lines = buffer.split('\n')
    buffer = done ? '' : (lines.pop() ?? '')

    for (const line of lines) {
      if (!line.trim()) continue
      let parsed: unknown
      try {
        parsed = JSON.parse(line)
      } catch {
        throw createServerError(null)
      }
      onObject(parsed)
    }

    if (done) break
  }
}

/**
 * Fetch a stream that needs the caller's credentials, asking for fresh
 * headers so a long-running download does not fail on a stale token.
 */
export async function fetchWithFreshAuth(
  url: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = await getFreshAuthHeaders()
  return fetch(url, {
    ...init,
    credentials: 'include',
    headers: { ...headers, ...(init.headers as Record<string, string>) },
  })
}

/**
 * Read a server-sent event stream and hand each event's data to the caller.
 *
 * The model pull endpoint answers with `data:` lines. The reader keeps the
 * partial line in a buffer, so an event that arrives in two chunks is still
 * delivered as one.
 */
export async function readServerSentEvents(
  response: Response,
  onEvent: (data: string) => boolean | void
): Promise<void> {
  if (!response.ok || !response.body) {
    throw createServerError({ status: response.status })
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  for (;;) {
    const { done, value } = await reader.read()
    buffer += done ? decoder.decode() : decoder.decode(value, { stream: true })

    const lines = buffer.split('\n')
    buffer = done ? '' : (lines.pop() ?? '')

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue
      const data = line.slice(6)
      if (!data) continue
      // A handler that returns false has seen what it needed, so the stream
      // is closed instead of being read to the end.
      if (onEvent(data) === false) {
        await reader.cancel().catch(() => undefined)
        return
      }
    }

    if (done) break
  }
}

/**
 * Read a binary stream into one buffer, refusing to read more than the limit.
 *
 * A plugin document can be large, so the reader stops as soon as the limit is
 * passed instead of letting the browser download a file nobody wants.
 */
export async function readBinaryStream(
  response: Response,
  maxBytes: number
): Promise<Uint8Array> {
  if (!response.ok || !response.body) {
    throw createServerError({ status: response.status })
  }

  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0

  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxBytes) throw new RangeError('stream too large')
    chunks.push(value)
  }

  const total = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    total.set(chunk, offset)
    offset += chunk.byteLength
  }
  return total
}
