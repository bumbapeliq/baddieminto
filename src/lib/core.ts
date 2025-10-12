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

  // Helper to test a chosen 4 players and return a valid pairing
  function tryQuad(ids: string[]){
    const [a,b,c,d] = ids
    const opts = [ {A:[a,b],B:[c,d]}, {A:[a,c],B:[b,d]}, {A:[a,d],B:[b,c]} ]
    for (const op of opts){
      if (!isPairBlacklisted(state.blacklist, op.A[0], op.A[1]) && !isPairBlacklisted(state.blacklist, op.B[0], op.B[1])) return op
    }
    return null as null | {A:string[];B:string[]}
  }

  // Bucket by games to force near-equal participation
  const minGames = Math.min(...available.map(p=>p.games))
  const b0 = available.filter(p=>p.games===minGames).sort((a,b)=> a.lastPlayed - b.lastPlayed)
  const b1 = available.filter(p=>p.games===minGames+1).sort((a,b)=> a.lastPlayed - b.lastPlayed)
  const b2 = available.filter(p=>p.games===minGames+2).sort((a,b)=> a.lastPlayed - b.lastPlayed)

  // Limit search width for performance
  const T0 = Math.min(8, b0.length)
  const T1 = Math.min(6, b1.length)
  const T2 = Math.min(4, b2.length)

  // Strategy 1: 4 from b0
  if (b0.length>=4){
    for(let i=0;i<T0;i++) for(let j=i+1;j<T0;j++) for(let k=j+1;k<T0;k++) for(let l=k+1;l<T0;l++){
      const res = tryQuad([b0[i].id,b0[j].id,b0[k].id,b0[l].id])
      if(res) return res
    }
  }
  // Strategy 2: 3 from b0 + 1 from b1
  if (b0.length>=3 && b1.length>=1){
    for(let i=0;i<T0;i++) for(let j=i+1;j<T0;j++) for(let k=j+1;k<T0;k++) for(let l=0;l<T1;l++){
      const res = tryQuad([b0[i].id,b0[j].id,b0[k].id,b1[l].id])
      if(res) return res
    }
  }
  // Strategy 3: 2 from b0 + 2 from b1
  if (b0.length>=2 && b1.length>=2){
    for(let i=0;i<T0;i++) for(let j=i+1;j<T0;j++) for(let k=0;k<T1;k++) for(let l=k+1;l<T1;l++){
      const res = tryQuad([b0[i].id,b0[j].id,b1[k].id,b1[l].id])
      if(res) return res
    }
  }
  // Strategy 4: 1 from b0 + 3 from b1
  if (b0.length>=1 && b1.length>=3){
    for(let i=0;i<T0;i++) for(let j=0;j<T1;j++) for(let k=j+1;k<T1;k++) for(let l=k+1;l<T1;l++){
      const res = tryQuad([b0[i].id,b1[j].id,b1[k].id,b1[l].id])
      if(res) return res
    }
  }
  // Strategy 5: expand to b2 minimally
  if (b2.length>0){
    const pools: string[][] = []
    // 2 from b0 + 1 from b1 + 1 from b2
    if (b0.length>=2 && b1.length>=1){
      for(let i=0;i<T0;i++) for(let j=i+1;j<T0;j++) for(let k=0;k<T1;k++) for(let l=0;l<T2;l++){
        pools.push([b0[i].id,b0[j].id,b1[k].id,b2[l].id])
      }
    }
    // 1 from each bucket + 1 extra from b1/b2
    if (b0.length>=1 && b1.length>=1){
      for(let i=0;i<T0;i++) for(let j=0;j<T1;j++) for(let k=0;k<T2;k++){
        // extra from b1
        for(let e=j+1;e<T1;e++) pools.push([b0[i].id,b1[j].id,b1[e].id,b2[k].id])
        // or extra from b2
        for(let e=k+1;e<T2;e++) pools.push([b0[i].id,b1[j].id,b2[k].id,b2[e].id])
      }
    }
    for(const ids of pools){ const res = tryQuad(ids); if(res) return res }
  }

  // Ultimate fallback: fairness-ordered list with progressive K
  const ordered = available.slice().sort((a,b)=>{
    if (a.games !== b.games) return a.games - b.games
    if (a.lastPlayed !== b.lastPlayed) return a.lastPlayed - b.lastPlayed
    return 0
  })
  for (let K=4; K<=Math.min(10, ordered.length); K++){
    for (let t=0;t<100;t++){
      const used = new Set<number>()
      const pick: string[] = []
      while (pick.length < 4){ const i = Math.floor(Math.random()*K); if(!used.has(i)){ used.add(i); pick.push(ordered[i].id) } }
      const res = tryQuad(pick)
      if(res) return res
    }
  }
  return null
}
