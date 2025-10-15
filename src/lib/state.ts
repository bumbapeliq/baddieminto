import type { State } from '@/types'
import { now } from '@/lib/core'

export const STORAGE_KEY = 'badmintonDataV1'

export function DefaultState(): State {
  return {
    players: [],
    courts: [],
    blacklist: {},
    matches: [],
    settings: { promotionThresholds: [5, 15, 30], recentPairLimit: 5, minRestMatches: 2 },
    meta: { createdAt: now(), updatedAt: now(), version: 1 },
  }
}
