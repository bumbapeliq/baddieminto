import React, { useMemo, useRef, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import html2canvas from 'html2canvas'

type Player = { id: string; name: string; rank: number; wins: number; losses: number; games: number }
type Match = { id: string; courtId: string; ts: number; teamA: string[]; teamB: string[]; status: 'ongoing'|'completed'|'canceled'; winner: null|'A'|'B'; snapshotNames: Record<string,string> }
type State = { players: Player[]; matches: Match[]; settings: { promotionThresholds: [number,number,number] } }

const RANKS = ["Pemula","Menengah","Lumayan Jago","Master Badminton"]

function computeElo(state: State, base = 1200, K = 24){
  const rating = new Map<string, number>()
  state.players.forEach(p=> rating.set(p.id, base))
  const completed = state.matches.filter(m=>m.status==='completed').slice().sort((a,b)=> a.ts-b.ts)
  for(const m of completed){
    const ra = (rating.get(m.teamA[0]) ?? base + rating.get(m.teamA[1]) ?? base)/2
    const rb = (rating.get(m.teamB[0]) ?? base + rating.get(m.teamB[1]) ?? base)/2
    const Ea = 1 / (1 + Math.pow(10, (rb - ra)/400))
    const Eb = 1 - Ea
    const Sa = m.winner==='A' ? 1 : 0
    const Sb = m.winner==='B' ? 1 : 0
    for(const pid of m.teamA){ rating.set(pid, (rating.get(pid) ?? base) + K * (Sa - Ea)) }
    for(const pid of m.teamB){ rating.set(pid, (rating.get(pid) ?? base) + K * (Sb - Eb)) }
  }
  return rating
}

function computeCurrentStreak(state: State, playerId: string){
  const matches = state.matches.filter(m=>m.status==='completed' && ([...m.teamA, ...m.teamB].includes(playerId))).sort((a,b)=> b.ts - a.ts)
  let streak = 0
  for(const m of matches){
    const win = (m.winner==='A' && m.teamA.includes(playerId)) || (m.winner==='B' && m.teamB.includes(playerId))
    if(win) streak++
    else break
  }
  return streak
}

export default function LeaderboardPanel({ state }: { state: State }){
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'rating'|'wins'|'winrate'|'games'>('rating')
  const ratings = useMemo(()=> computeElo(state), [state.players, state.matches])
  const rows = useMemo(()=>{
    return state.players
      .filter(p => p.name.toLowerCase().includes(q.toLowerCase()))
      .map(p => {
        const rating = Math.round(ratings.get(p.id) ?? 1200)
        const winrate = p.games ? Math.round((p.wins / p.games) * 100) : 0
        const streak = computeCurrentStreak(state, p.id)
        return { ...p, rating, winrate, streak }
      })
      .sort((a,b) => {
        if (sort==='rating') return b.rating - a.rating
        if (sort==='wins') return b.wins - a.wins || b.winrate - a.winrate
        if (sort==='winrate') return b.winrate - a.winrate || b.games - a.games
        if (sort==='games') return b.games - a.games || b.winrate - a.winrate
        return 0
      })
  }, [state.players, ratings, sort, q])

  const showcaseRef = useRef<HTMLDivElement>(null)
  const [showcaseOpen, setShowcaseOpen] = useState(false)

  async function handleShowcase(){
    if(rows.length === 0){ alert('Belum ada pemain untuk dipamerkan.'); return }
    setShowcaseOpen(true)
    await new Promise(r => requestAnimationFrame(()=> r(null)))
    const node = showcaseRef.current
    if(!node) return
    const canvas = await html2canvas(node, { scale: 2, backgroundColor: '#ffffff' })
    const dataUrl = canvas.toDataURL('image/png')
    const a = document.createElement('a')
    a.href = dataUrl
    a.download = 'leaderboard.png'
    a.click()
    setShowcaseOpen(false)
  }

  return (
    <>
      <Card className="mb-4">
        <CardHeader>
          <CardTitle>Panduan Peringkat (Rank)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-slate-700">
            <div className="font-medium">Cara Kerja</div>
            <ul className="mt-1 list-disc pl-5">
              <li>Level: Pemula → Menengah → Lumayan Jago → Master Badminton.</li>
              <li>Kenaikan level berdasarkan total kemenangan (wins) kumulatif pemain.</li>
              <li>Rank dihitung ulang otomatis jika Threshold diubah atau saat history/stats direset.</li>
            </ul>
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs font-semibold text-slate-600">Threshold Saat Ini</div>
              <RankThresholds thresholds={state.settings.promotionThresholds} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Leaderboard</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-3 flex w-full flex-col items-stretch gap-3 sm:mb-4 sm:w-auto sm:flex-row sm:items-center">
            <div className="hidden sm:block sm:w-64"><Input placeholder="Cari pemain..." value={q} onChange={e=>setQ(e.target.value)} /></div>
            <Select className="w-full sm:w-auto sm:min-w-[220px]" value={sort} onChange={e=>setSort(e.target.value as any)}>
              <option value="rating">Urutkan: Rating (ELO)</option>
              <option value="wins">Urutkan: Menang</option>
              <option value="winrate">Urutkan: Winrate</option>
              <option value="games">Urutkan: Main</option>
            </Select>
            <Button className="w-full sm:w-auto" onClick={handleShowcase}>Pamerkan Leaderboard</Button>
          </div>
          {rows.length===0 ? (
            <div className="text-slate-600">Belum ada pemain.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-2 py-2">#</th>
                    <th className="px-2 py-2">Pemain</th>
                    <th className="px-2 py-2">Peringkat</th>
                    <th className="px-2 py-2">Rating</th>
                    <th className="px-2 py-2">Menang</th>
                    <th className="px-2 py-2">Kalah</th>
                    <th className="px-2 py-2">Main</th>
                    <th className="px-2 py-2">Winrate</th>
                    <th className="px-2 py-2">Streak</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, idx) => (
                    <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="px-2 py-2">{idx+1}</td>
                      <td className="px-2 py-2 font-medium">{r.name}</td>
                      <td className="px-2 py-2"><Badge>{RANKS[r.rank]}</Badge></td>
                      <td className="px-2 py-2 font-semibold">{r.rating}</td>
                      <td className="px-2 py-2">{r.wins}</td>
                      <td className="px-2 py-2">{r.losses}</td>
                      <td className="px-2 py-2">{r.games}</td>
                      <td className="px-2 py-2">{r.winrate}%</td>
                      <td className="px-2 py-2">{r.streak>0? `W${r.streak}` : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Offscreen showcase canvas source */}
      {showcaseOpen && (
        <div style={{ position: 'fixed', left: -10000, top: 0, width: 1024, background: '#ffffff', padding: 24 }} ref={showcaseRef}>
          <div style={{
            borderRadius: 16,
            background: 'linear-gradient(90deg,#10b981,#f59e0b)',
            color: 'white',
            padding: 20,
            fontWeight: 700,
            fontSize: 28,
          }}>Badminton Match — Leaderboard</div>
          <div style={{ marginTop: 8, color: '#0f172a', opacity: 0.8, fontSize: 14 }}>{new Date().toLocaleString()}</div>
          <div style={{ marginTop: 16, display: 'grid', gap: 8 }}>
            {rows.slice(0, 10).map((r, idx) => {
              const medal = idx===0? '🥇' : idx===1? '🥈' : idx===2? '🥉' : `${idx+1}.`
              return (
                <div key={r.id} style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  border: '1px solid #e2e8f0',
                  borderRadius: 12,
                  padding: '10px 12px',
                  background: idx<3? '#f0fdf4' : '#ffffff'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ width: 36, textAlign: 'center', fontSize: 20 }}>{medal}</div>
                    <div>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>{r.name}</div>
                      <div style={{ fontSize: 12, color: '#475569' }}>WR {r.winrate}% • W{r.wins}-L{r.losses}</div>
                    </div>
                  </div>
                  <div style={{ fontWeight: 700, color: '#064e3b' }}>{r.rating}</div>
                </div>
              )
            })}
          </div>
          <div style={{ marginTop: 12, fontSize: 12, color: '#64748b' }}>Top {Math.min(10, rows.length)} dari {rows.length} pemain</div>
        </div>
      )}
    </>
  )
}

function RankThresholds({ thresholds }: { thresholds: [number,number,number] }){
  const [t1,t2,t3] = thresholds
  return (
    <ul className="mt-1 space-y-1 text-slate-700">
      <li>Pemula → Menengah: menang ≥ <span className="font-semibold">{t1}</span></li>
      <li>Menengah → Lumayan Jago: menang ≥ <span className="font-semibold">{t2}</span></li>
      <li>Lumayan Jago → Master Badminton: menang ≥ <span className="font-semibold">{t3}</span></li>
    </ul>
  )
}
