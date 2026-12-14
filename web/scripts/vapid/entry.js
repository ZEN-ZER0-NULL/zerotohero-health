// Quelle für backend/pb_hooks/lib/vapid.js (Entscheidung 39). Erzeugen: npm run vapid
// Signiert VAPID-Token (RFC 8292, ES256) in der JavaScript-Umgebung von PocketBase.
// Dort fehlen crypto.getRandomValues, btoa und Intl: Zufall kommt vom Aufrufer (Hex aus $security),
// Base64url ist hier selbst geschrieben. Die Signatur selbst ist deterministisch (RFC 6979).
import { p256 } from '@noble/curves/p256'
import { sha256 } from '@noble/hashes/sha256'

const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

/** Bytes als Base64url ohne Auffüllung */
export function b64u(u8) {
  let o = ''
  for (let i = 0; i < u8.length; i += 3) {
    const n = (u8[i] << 16) | ((u8[i + 1] || 0) << 8) | (u8[i + 2] || 0)
    o += A[(n >> 18) & 63] + A[(n >> 12) & 63] + (i + 1 < u8.length ? A[(n >> 6) & 63] : '') + (i + 2 < u8.length ? A[n & 63] : '')
  }
  return o
}

/** Base64url (ohne Auffüllung) als Bytes */
export function unb64u(s) {
  const out = []
  let buf = 0
  let bits = 0
  for (const c of s) {
    const v = A.indexOf(c)
    if (v < 0) throw new Error('kein Base64url')
    buf = ((buf << 6) | v) & 0xffffff
    bits += 6
    if (bits >= 8) {
      bits -= 8
      out.push((buf >> bits) & 255)
    }
  }
  return new Uint8Array(out)
}

/** UTF-8 für ASCII-Text (JWT-Teile enthalten nur ASCII) */
function ascii(str) {
  const out = new Uint8Array(str.length)
  for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 127
  return out
}

/**
 * Schlüsselpaar aus 32 zufälligen Bytes (als 64 Hex-Zeichen).
 * priv: Base64url des privaten Schlüssels, pub: Base64url des unkomprimierten öffentlichen Punkts (65 Bytes).
 */
export function keysFromHex(hex) {
  if (!/^[0-9a-f]{64}$/.test(hex)) throw new Error('64 Hex-Zeichen erwartet')
  const priv = Uint8Array.from(hex.match(/../g).map((x) => parseInt(x, 16)))
  if (!p256.utils.isValidPrivateKey(priv)) throw new Error('ungültiger Schlüssel')
  return { priv: b64u(priv), pub: b64u(p256.getPublicKey(priv, false)) }
}

/** VAPID-JWT: aud = Ursprung des Push-Dienstes, sub = Kontakt (mailto: oder https:), exp in Sekunden */
export function jwt(privB64, aud, sub, exp) {
  const priv = unb64u(privB64)
  const h = b64u(ascii(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const p = b64u(ascii(JSON.stringify({ aud, exp, sub })))
  const sig = p256.sign(sha256(ascii(h + '.' + p)), priv).toCompactRawBytes()
  return h + '.' + p + '.' + b64u(sig)
}
