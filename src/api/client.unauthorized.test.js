import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

describe('API client 401 handling', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    const store = new Map()
    vi.stubGlobal('sessionStorage', {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
      clear: () => store.clear()
    })
    vi.stubGlobal('window', {
      location: {
        pathname: '/login',
        replace: vi.fn()
      }
    })
    vi.resetModules()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    vi.resetModules()
  })

  it('does not reload login when an unauthenticated call returns 401', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
        text: async () => '{"message":"Unauthorized"}'
      })
    )
    const { createApiClient } = await import('@/api/client.js')
    const client = createApiClient('http://localhost:5173/api', '')
    await expect(client.post('auth/login', { email: 'a@b.c', password: 'x' })).rejects.toMatchObject({
      status: 401
    })
    expect(window.location.replace).not.toHaveBeenCalled()
  })

  it('clears a credentialed session on 401 without reloading if already on login', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
        text: async () => '{"message":"Unauthorized"}'
      })
    )
    const { useAuthStore } = await import('@/stores/auth.js')
    const { createApiClient } = await import('@/api/client.js')
    const auth = useAuthStore()
    auth.setCredentials('http://localhost:5173/api', 'stale-token')
    const client = createApiClient(auth.baseUrl, auth.token)
    await expect(client.get('auth/whoami')).rejects.toMatchObject({ status: 401 })
    expect(auth.token).toBe('')
    expect(window.location.replace).not.toHaveBeenCalled()
  })
})
