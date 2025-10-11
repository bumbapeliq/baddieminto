import type { State, Match } from '@/types'

export const uid = () => Math.random().toString(36).slice(2,10)
export const now = () => Date.now()
export const pairKey = (a: string, b: string) => [a,b].sort().join('|')

export function rankForWins(wins: number, thresholds: [number,number,number]){
  const [t1,t2,t3]=thresholds
  if(wins>=t3) return 3
  if(wins>=t2) return 2
  if(wins>=t1) return 1
  return 0
}

export function getCurrentlyPlayingIds(matches: Match[]){
  const set = new Set<string>()
  matches.forEach(m=>{ if(m.status==='ongoing') [...m.teamA,...m.teamB].forEach(id=>set.add(id)) })
  return set
}

export function isPairBlacklisted(blacklist: Record<string, boolean>, a: string, b: string){
  return !!blacklist[pairKey(a,b)]
}

// Fairness: fewest games first, then oldest lastPlayed, with slight randomness
export function pickPlayersForMatch(state: State){
  const playing = getCurrentlyPlayingIds(state.matches)
  const available = state.players.filter(p=>!playing.has(p.id))
  if (available.length < 4) return null as null | {A:string[];B:string[]}
  const sorted = [...available].sort((a,b)=>{
    if (a.games !== b.games) return a.games - b.games
    if (a.lastPlayed !== b.lastPlayed) return a.lastPlayed - b.lastPlayed
    return Math.random() - 0.5
  })
  const K = Math.min(8, sorted.length)
  const cand = sorted.slice(0, K)
  for (let t=0;t<200;t++){
    const used = new Set<number>()
    const pick: string[] = []
    while (pick.length < 4){ const i = Math.floor(Math.random()*K); if(!used.has(i)){ used.add(i); pick.push(cand[i].id) } }
    const [a,b,c,d] = pick
    const opts = [ {A:[a,b],B:[c,d]}, {A:[a,c],B:[b,d]}, {A:[a,d],B:[b,c]} ]
    for (const op of opts){
      if (!isPairBlacklisted(state.blacklist, op.A[0], op.A[1]) && !isPairBlacklisted(state.blacklist, op.B[0], op.B[1])) return op
    }
  }
  const [a,b,c,d] = sorted.slice(0,4).map(p=>p.id)
  const opts = [ {A:[a,b],B:[c,d]}, {A:[a,c],B:[b,d]}, {A:[a,d],B:[b,c]} ]
  for (const op of opts){ if(!isPairBlacklisted(state.blacklist, op.A[0], op.A[1]) && !isPairBlacklisted(state.blacklist, op.B[0], op.B[1])) return op }
  return null
}

