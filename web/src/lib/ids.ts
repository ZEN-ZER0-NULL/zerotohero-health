// IDs erzeugt das Gerät (Entscheidung 17): PocketBase-kompatibel, 15 Zeichen a-z0-9.
// So entsteht ein Eintrag beim erneuten Senden nicht doppelt.
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789'
// größtes Vielfaches von 36 unter 256: Werte darüber verwerfen, damit jedes Zeichen gleich oft vorkommt
const LIMIT = 252

export function newId(): string {
  let out = ''
  while (out.length < 15) {
    const bytes = new Uint8Array(32)
    crypto.getRandomValues(bytes)
    for (const b of bytes) {
      if (b < LIMIT && out.length < 15) out += ALPHABET[b % 36]
    }
  }
  return out
}

export const ID_PATTERN = /^[a-z0-9]{15}$/
