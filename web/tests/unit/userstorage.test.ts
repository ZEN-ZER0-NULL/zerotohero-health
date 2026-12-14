import { beforeEach, describe, expect, it } from 'vitest'
import { clearUserStorage, readUserItem, writeUserItem } from '../../src/lib/userstorage'

// einfacher Ersatz für localStorage (Tests laufen unter Node)
class Mem {
  [k: string]: unknown
  getItem(k: string) {
    return Object.prototype.hasOwnProperty.call(this, k) ? (this[k] as string) : null
  }
  setItem(k: string, v: string) {
    this[k] = String(v)
  }
  removeItem(k: string) {
    delete this[k]
  }
}

describe('Ablage pro Person', () => {
  beforeEach(() => {
    ;(globalThis as { localStorage?: unknown }).localStorage = new Mem()
  })

  it('liest, schreibt und entfernt beim Abmelden nur die eigenen Schlüssel', () => {
    expect(readUserItem('x', 1)).toBe(1)
    writeUserItem('ernaehrung.foods', { a: { name: 'Apfel' } })
    localStorage.setItem('zth-modules-disabled', '[]')
    expect(readUserItem('ernaehrung.foods', {})).toEqual({ a: { name: 'Apfel' } })
    clearUserStorage()
    expect(readUserItem('ernaehrung.foods', null)).toBeNull()
    expect(localStorage.getItem('zth-modules-disabled')).toBe('[]')
  })

  it('kaputter Inhalt ergibt den Standardwert', () => {
    localStorage.setItem('zth-user:k', '{kaputt')
    expect(readUserItem('k', 'std')).toBe('std')
  })
})
