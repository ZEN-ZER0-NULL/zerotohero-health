import PocketBase from 'pocketbase'

// Die Web-App wird vom selben Server ausgeliefert wie die API. Keine fremden Server (Regel 6).
export const pb = new PocketBase(import.meta.env.VITE_PB_URL || window.location.origin)
pb.autoCancellation(false)
