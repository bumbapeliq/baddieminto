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
    // avoid repeating the exact same quartet as recent matches
    const key = ids.slice().sort().join('|')
    if (recentQuartets.has(key)) return null
    const [a,b,c,d] = ids
    const opts = [ {A:[a,b],B:[c,d]}, {A:[a,c],B:[b,d]}, {A:[a,d],B:[b,c]} ]
    for (const op of opts){
      if (!isPairBlacklisted(state.blacklist, op.A[0], op.A[1]) && !isPairBlacklisted(state.blacklist, op.B[0], op.B[1])) return op
    }
    return null as null | {A:string[];B:string[]}
  }

  // Build set of recent quartets to reduce repetition
  const recentQuartets = new Set<string>()
  state.matches
    .slice()
    .sort((a,b)=> b.ts - a.ts)
    .slice(0, 12)
    .forEach(m=>{
      const ids = [...m.teamA, ...m.teamB]
      if (ids.length===4) recentQuartets.add(ids.slice().sort().join('|'))
    })

  // Bucket by games to force near-equal participation
  const minGames = Math.min(...available.map(p=>p.games))
  const b0 = available.filter(p=>p.games===minGames).sort((a,b)=> a.lastPlayed - b.lastPlayed)
  const b1 = available.filter(p=>p.games===minGames+1).sort((a,b)=> a.lastPlayed - b.lastPlayed)
  const b2 = available.filter(p=>p.games===minGames+2).sort((a,b)=> a.lastPlayed - b.lastPlayed)

  // Limit search width for performance
  const T0 = Math.min(8, b0.length)
  const T1 = Math.min(6, b1.length)
  const T2 = Math.min(4, b2.length)

  // Random sampling per strategy to avoid repetition
  function sampleIds(arr: {id:string}[], take: number){
    if(arr.length < take) return null as string[] | null
    const idxs = [...Array(arr.length).keys()]
    for(let i=idxs.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [idxs[i],idxs[j]]=[idxs[j],idxs[i]] }
    return idxs.slice(0,take).map(i=>arr[i].id)
  }

  // Strategy 1: 4 from b0
  if (b0.length>=4){
    for(let t=0;t<80;t++){
      const ids = sampleIds(b0.slice(0,T0), 4); if(!ids) break; const res = tryQuad(ids); if(res) return res
    }
  }
  // Strategy 2: 3 from b0 + 1 from b1
  if (b0.length>=3 && b1.length>=1){
    for(let t=0;t<80;t++){
      const a = sampleIds(b0.slice(0,T0),3); const b = sampleIds(b1.slice(0,T1),1)
      if(a&&b){ const res=tryQuad([...a,...b]); if(res) return res }
    }
  }
  // Strategy 3: 2 from b0 + 2 from b1
  if (b0.length>=2 && b1.length>=2){
    for(let t=0;t<80;t++){
      const a = sampleIds(b0.slice(0,T0),2); const b = sampleIds(b1.slice(0,T1),2)
      if(a&&b){ const res=tryQuad([...a,...b]); if(res) return res }
    }
  }
  // Strategy 4: 1 from b0 + 3 from b1
  if (b0.length>=1 && b1.length>=3){
    for(let t=0;t<80;t++){
      const a = sampleIds(b0.slice(0,T0),1); const b = sampleIds(b1.slice(0,T1),3)
      if(a&&b){ const res=tryQuad([...a,...b]); if(res) return res }
    }
  }
  // Strategy 5: expand to b2 minimally
  if (b2.length>0){
    for(let t=0;t<100;t++){
      const pick: string[] = []
      const need0 = Math.min(2, Math.max(0, 2 - Math.floor(Math.random()*2))) // bias to use up to 2 from b0
      const need1 = Math.min(2, 4 - need0 - 1)
      const need2 = 4 - need0 - need1
      const a = need0? sampleIds(b0.slice(0,T0), need0):[]
      const b = need1? sampleIds(b1.slice(0,T1), need1):[]
      const c = need2? sampleIds(b2.slice(0,T2), need2):[]
      if((a?.length||0)+(b?.length||0)+(c?.length||0)===4){
        const res = tryQuad([...(a as string[]), ...(b as string[]), ...(c as string[])])
        if(res) return res
      }
    }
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
