import { describe, it, expect, vi } from 'vitest'

vi.mock('../../src/lib/pb', () => ({ pb: {} }))
import { fromB64u, pushSupport } from '../../src/lib/push.svelte'

describe('Push auf dem Gerät', () => {
  it('Base64url in Bytes, mit und ohne Auffüllung', () => {
    expect([...fromB64u('AQID')]).toEqual([1, 2, 3])
    expect([...fromB64u('-_8')]).toEqual([251, 255])
    expect([...fromB64u('AQ')]).toEqual([1])
    // öffentlicher VAPID-Schlüssel: 65 Bytes, unkomprimierter Punkt
    const key = Buffer.from(Uint8Array.from({ length: 65 }, (_, i) => (i === 0 ? 4 : i))).toString('base64url')
    expect(fromB64u(key).length).toBe(65)
    expect(fromB64u(key)[0]).toBe(4)
  })
  it('ohne Service Worker und Push: nicht unterstützt', () => {
    expect(pushSupport()).toBe('unsupported')
  })
})
