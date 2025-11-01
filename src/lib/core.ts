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

// Build a set of recent pairs to avoid repeating the same partners too often
function getRecentPairs(matches: Match[], windowSize = 6){
  const recent = matches
    .filter(m => m.status === 'ongoing' || m.status === 'completed')
    .slice()
    .sort((a,b)=> b.ts - a.ts)
    .slice(0, Math.max(0, windowSize))
  const set = new Set<string>()
  for(const m of recent){
    if(m.teamA?.length===2) set.add(pairKey(m.teamA[0], m.teamA[1]))
    if(m.teamB?.length===2) set.add(pairKey(m.teamB[0], m.teamB[1]))
  }
  return set
}

// Build partner frequency map from history (ongoing + completed)
function buildPartnerCounts(matches: Match[]){
  const map = new Map<string, number>()
  matches
    .filter(m => m.status === 'ongoing' || m.status === 'completed')
    .forEach(m => {
      if(m.teamA?.length===2){ const k = pairKey(m.teamA[0], m.teamA[1]); map.set(k, (map.get(k)||0)+1) }
      if(m.teamB?.length===2){ const k = pairKey(m.teamB[0], m.teamB[1]); map.set(k, (map.get(k)||0)+1) }
    })
  return map
}

// Players who appeared in the most recent N matches (exclude 'canceled')
function getRecentlyPlayedIds(matches: Match[], cooldownMatches = 1){
  const recent = matches
    .filter(m => m.status === 'ongoing' || m.status === 'completed')
    .slice()
    .sort((a,b)=> b.ts - a.ts)
    .slice(0, Math.max(0, cooldownMatches))
  const set = new Set<string>()
  for(const m of recent){
    ;[...m.teamA, ...m.teamB].forEach(id => set.add(id))
  }
  return set
}

// Fairness: fewest games first, then oldest lastPlayed, with slight randomness
export function pickPlayersForMatch(state: State){
  const playing = getCurrentlyPlayingIds(state.matches)
  const restGap = Math.max(0, state.settings.minRestMatches ?? 2)
  const recentPlayed = getRecentlyPlayedIds(state.matches, restGap)
  // Only consider active players and those not currently playing
  let available = state.players.filter(p=> (p.active !== false) && !playing.has(p.id))
  // Enforce min rest-gap when possible (only if still >=4 players remain)
  const excl = available.filter(p=>!recentPlayed.has(p.id))
  if (excl.length >= 4) available = excl
  if (available.length < 4) return null as null | {A:string[];B:string[]}

  // Whether to forbid repeating the exact same quartet
  // Relax this when the pool is small or options are saturated to avoid dead-ends
  let forbidQuartetRepeat = available.length > 4

  // Partner usage frequencies to promote unique pairings
  const partnerCounts = buildPartnerCounts(state.matches)

  // Helper to test a chosen 4 players and return a valid pairing
  function tryQuad(ids: string[]){
    // avoid repeating the exact same quartet as recent matches
    const key = ids.slice().sort().join('|')
    if (forbidQuartetRepeat && recentQuartets.has(key)) return null
    const [a,b,c,d] = ids
    const opts = [ {A:[a,b],B:[c,d]}, {A:[a,c],B:[b,d]}, {A:[a,d],B:[b,c]} ]

    const okBlacklist = (op:{A:string[];B:string[]}) => !isPairBlacklisted(state.blacklist, op.A[0], op.A[1]) && !isPairBlacklisted(state.blacklist, op.B[0], op.B[1])
    const avoidRecent = (op:{A:string[];B:string[]}) => !recentPairs.has(pairKey(op.A[0],op.A[1])) && !recentPairs.has(pairKey(op.B[0],op.B[1]))
    const preferMixing = (op:{A:string[];B:string[]}) => {
      const lowA = (lowGroupIds.has(op.A[0])?1:0) + (lowGroupIds.has(op.A[1])?1:0)
      const lowB = (lowGroupIds.has(op.B[0])?1:0) + (lowGroupIds.has(op.B[1])?1:0)
      return lowA <= 1 && lowB <= 1
    }
    const partnerCount = (op:{A:string[];B:string[]}) => {
      const cA = partnerCounts.get(pairKey(op.A[0], op.A[1])) || 0
      const cB = partnerCounts.get(pairKey(op.B[0], op.B[1])) || 0
      return { cA, cB }
    }

    // First pass: strictly avoid recent pairs (recentPairLimit)
    let candidates = opts.filter(op => okBlacklist(op) && avoidRecent(op))
    if(candidates.length===0) candidates = opts.filter(op => okBlacklist(op))

    // Choose best option by lexicographic score (lower is better)
    let best: {A:string[];B:string[]}|null = null
    let bestScore: number[]|null = null
    for(const op of candidates){
      const mixPenalty = preferMixing(op) ? 0 : 1
      const recentPenalty = avoidRecent(op) ? 0 : 1
      const {cA, cB} = partnerCount(op)
      const nonFreshCount = (cA>0?1:0) + (cB>0?1:0)
      const sumCount = cA + cB
      const score = [mixPenalty, recentPenalty, nonFreshCount, sumCount]
      if(!best || compareLex(score, bestScore! ) < 0){ best = op; bestScore = score }
    }
    return best as null | {A:string[];B:string[]}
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

  // If the number of distinct quartets is small and has been exhausted recently,
  // disable the quartet repeat ban to ensure we can always form a match.
  const n = available.length
  const comb4 = (k:number) => (k<4?0: (k*(k-1)*(k-2)*(k-3))/24)
  const totalQuartets = comb4(n)
  if (n <= 6 || recentQuartets.size >= totalQuartets - 1) {
    forbidQuartetRepeat = false
  }

  // Also track recent pairs to avoid repeating partners too frequently
  const recentPairs = getRecentPairs(state.matches, Math.max(0, state.settings.recentPairLimit ?? 6))

  // Lexicographic comparator
  function compareLex(a:number[], b:number[]){
    for(let i=0;i<Math.max(a.length,b.length);i++){
      const av = a[i]??0, bv=b[i]??0
      if(av<bv) return -1
      if(av>bv) return 1
    }
    return 0
  }

  // Bucket by games to force near-equal participation
  const minGames = Math.min(...available.map(p=>p.games))
  const b0 = available.filter(p=>p.games===minGames).sort((a,b)=> a.lastPlayed - b.lastPlayed)
  const b1 = available.filter(p=>p.games===minGames+1).sort((a,b)=> a.lastPlayed - b.lastPlayed)
  const b2 = available.filter(p=>p.games===minGames+2).sort((a,b)=> a.lastPlayed - b.lastPlayed)

  // Identify the lowest-games group ids for mixing rule
  const lowGroupIds = new Set(b0.map(p=>p.id))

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

  // Exhaustive final fallback: try all 4-combinations and all pairings, ignoring
  // recent-pair and quartet repetition constraints, but still respecting blacklist.
  // This ensures we can generate a match if any non-blacklisted pairing exists.
  const idsAll = ordered.map(p=>p.id)
  for (let i=0;i<idsAll.length;i++){
    for (let j=i+1;j<idsAll.length;j++){
      for (let k=j+1;k<idsAll.length;k++){
        for (let l=k+1;l<idsAll.length;l++){
          const quad = [idsAll[i], idsAll[j], idsAll[k], idsAll[l]]
          const opts = [ {A:[quad[0],quad[1]],B:[quad[2],quad[3]]}, {A:[quad[0],quad[2]],B:[quad[1],quad[3]]}, {A:[quad[0],quad[3]],B:[quad[1],quad[2]]} ]
          for (const op of opts){
            if (!isPairBlacklisted(state.blacklist, op.A[0], op.A[1]) && !isPairBlacklisted(state.blacklist, op.B[0], op.B[1])){
              return op
            }
          }
        }
      }
    }
  }
  return null
}
