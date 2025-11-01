export type Player = { id: string; name: string; rank: number; wins: number; losses: number; games: number; lastPlayed: number; active?: boolean }
export type Court = { id: string; name: string; currentMatchId: string | null }
export type Match = { id: string; courtId: string; ts: number; teamA: string[]; teamB: string[]; status: 'ongoing'|'completed'|'canceled'; winner: null|'A'|'B'; snapshotNames: Record<string,string> }
export type State = { players: Player[]; courts: Court[]; blacklist: Record<string,boolean>; matches: Match[]; settings: { promotionThresholds: [number,number,number]; recentPairLimit?: number; minRestMatches?: number }; meta: any }
