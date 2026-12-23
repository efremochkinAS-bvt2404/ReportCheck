import { useEffect, useState } from 'react'
let token = ''
let pending: Promise<void> | undefined
export function authorize(value: string) {
  token = value
}
async function request<T>(
  path: string,
  method: string,
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = { 'X-ReportCheck': '1' }
  if (token) headers.Authorization = 'Bearer ' + token
  const data = body instanceof FormData ? body : JSON.stringify(body)
  if (typeof data === 'string') headers['Content-Type'] = 'application/json'
  const res = await fetch('/api/v1' + path, {
    method,
    headers,
    body: data,
  }).catch(() => {
    throw Error('Сервер недоступен')
  })
  if (res.status === 204) return undefined as T
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    const detail = json.detail
    const message = Array.isArray(detail)
      ? detail.map((e) => e.loc.slice(1).join('.') + ' — ' + e.msg).join(', ')
      : detail
    throw Object.assign(Error(message || 'Ошибка сервера ' + res.status), {
      status: res.status,
    })
  }
  return json
}
export function restore() {
  return (pending ??= request<{ access_token: string }>('/auth/refresh', 'POST')
    .then((r) => authorize(r.access_token))
    .finally(() => {
      pending = undefined
    }))
}
export async function api<T>(
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  const before = token
  try {
    return await request<T>(path, method, body)
  } catch (e) {
    if (
      !(e instanceof Error && 'status' in e && e.status === 401) ||
      (path.startsWith('/auth/') && path != '/auth/me')
    )
      throw e
    try {
      if (before === token) await restore()
      return await request<T>(path, method, body)
    } catch (err) {
      if (err instanceof Error && 'status' in err && err.status === 401)
        window.dispatchEvent(new Event('expired'))
      throw err
    }
  }
}
export function useData<T>(path: string) {
  const [result, set] = useState<{ data?: T; error?: string }>({})
  useEffect(() => {
    let active = true
    if (path)
      api<T>(path)
        .then((data) => {
          if (active) set({ data })
        })
        .catch((e) => {
          if (active) set({ error: e.message })
        })
    return () => {
      active = false
    }
  }, [path])
  return result
}
export function useTask() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function run(action: () => Promise<void>) {
    setError('')
    setBusy(true)
    try {
      await action()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка запроса')
    } finally {
      setBusy(false)
    }
  }
  return { run, error, busy }
}
