/**
 * The one place a request is built, sent and unwrapped. Every namespace module
 * below goes through `apiRequest`, so error shape, credentials and JSON
 * handling cannot drift between features.
 */

export class ApiRequestError extends Error {
  status: number
  fields?: Record<string, string>

  constructor(status: number, message: string, fields?: Record<string, string>) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
    this.fields = fields
  }
}

const API_BASE = import.meta.env.VITE_API_URL ?? '/api'

export interface RequestOptions {
  method?: string
  body?: unknown
  /** Cancels the request when a hook's effect is torn down. */
  signal?: AbortSignal
}

/** True for an aborted fetch, so callers can stay quiet instead of showing an error. */
export function isAbortError(error: unknown): boolean {
  if (typeof DOMException !== 'undefined' && error instanceof DOMException) {
    return error.name === 'AbortError'
  }
  return error instanceof Error && error.name === 'AbortError'
}

/**
 * Minimal fetch wrapper for the PathYatra API. In development Vite proxies
 * /api to the Express server on :3001.
 *
 * Authentication rides on the HttpOnly session cookie, which the browser sends
 * automatically whenever `credentials: 'include'` is set — no token is ever held
 * in JS, localStorage or a header, so an XSS cannot steal the session.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json' }
  if (options.body !== undefined) headers['content-type'] = 'application/json'

  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? 'GET',
      headers,
      credentials: 'include',
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    })
  } catch (error) {
    if (isAbortError(error)) throw error
    throw new ApiRequestError(0, 'Cannot reach the PathYatra server. Make sure the API is running.')
  }

  const text = await response.text()
  let payload: unknown = null
  try {
    payload = text ? JSON.parse(text) : null
  } catch {
    payload = null
  }

  if (!response.ok) {
    const body = payload as { error?: string; fields?: Record<string, string> } | null
    const message =
      (body?.fields && Object.values(body.fields)[0]) || body?.error || `Request failed (${response.status})`
    throw new ApiRequestError(response.status, message, body?.fields)
  }

  return payload as T
}

/** Multipart upload (images only); the browser sets the boundary. */
export async function apiUpload<T>(
  path: string,
  formData: FormData,
  options: { signal?: AbortSignal } = {},
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { accept: 'application/json' },
      credentials: 'include',
      body: formData,
      signal: options.signal,
    })
  } catch (error) {
    if (isAbortError(error)) throw error
    throw new ApiRequestError(0, 'Cannot reach the PathYatra server.')
  }

  const text = await response.text()
  let payload: unknown = null
  try {
    payload = text ? JSON.parse(text) : null
  } catch {
    payload = null
  }

  if (!response.ok) {
    const body = payload as { error?: string; fields?: Record<string, string> } | null
    throw new ApiRequestError(
      response.status,
      body?.error || `Upload failed (${response.status})`,
      body?.fields,
    )
  }
  return payload as T
}

export function apiErrorMessage(error: unknown): string {
  return error instanceof ApiRequestError
    ? error.message
    : error instanceof Error
      ? error.message
      : 'Something went wrong. Please try again.'
}

export type AdminParams = Record<string, string | number | boolean | undefined | null>

/** Builds `?a=1&b=2`, skipping empty values so a filter reset leaves no residue. */
export function queryString(params?: AdminParams): string {
  if (!params) return ''
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}
